/**
 * Script de
 * inicialização do bot.
 *
 * Este script é
 * responsável por
 * iniciar a conexão
 * com o WhatsApp.
 *
 * Não é recomendado alterar
 * este arquivo,
 * a menos que você saiba
 * o que está fazendo.
 *
 * @author Dev Gui
 */
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  isJidBroadcast,
  isJidStatusBroadcast,
  useMultiFileAuthState,
} from "baileys";
import NodeCache from "node-cache";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pino from "pino";
import { PREFIX, TEMP_DIR } from "./config.js";
import { initializeAuthPersistence, persistAuthNow, resetAuthPersistence } from "./services/authPersistence.js";
import { load } from "./loader.js";
import { badMacHandler } from "./utils/badMacHandler.js";
import { onlyNumbers, question } from "./utils/index.js";
import {
  bannerLog,
  errorLog,
  infoLog,
  successLog,
  warningLog,
} from "./utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

const logger = pino(
  { timestamp: () => `,"time":"${new Date().toJSON()}"` },
  pino.destination(path.join(TEMP_DIR, "wa-logs.txt")),
);

logger.level = "error";

const msgRetryCounterCache = new NodeCache();
let logoutRecoveryInProgress = false;
let pairingRequestStarted = false;
let pairingRateLimited = false;

function formatPairingCode(code) {
  if (!code) return code;
  return code?.match(/.{1,4}/g)?.join("-") || code;
}

function clearScreenWithBanner() {
  console.clear();
  bannerLog();
}

export async function connect() {
  const baileysFolder = path.resolve(__dirname, "..", "assets", "auth", "baileys");

  await initializeAuthPersistence(baileysFolder);
  const { state, saveCreds } = await useMultiFileAuthState(baileysFolder);

  const { version } = await fetchLatestBaileysVersion();

  const socket = makeWASocket({
    version,
    logger,
    defaultQueryTimeoutMs: undefined,
    retryRequestDelayMs: 5000,
    auth: state,
    shouldIgnoreJid: (jid) =>
      isJidBroadcast(jid) || isJidStatusBroadcast(jid),
    connectTimeoutMs: 20_000,
    keepAliveIntervalMs: 30_000,
    maxMsgRetryCount: 5,
    markOnlineOnConnect: true,
    syncFullHistory: false,
    emitOwnEvents: false,
    msgRetryCounterCache,
    shouldSyncHistoryMessage: () => false,
  });

  socket.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "close") {
      const error = lastDisconnect?.error;
      const statusCode = error?.output?.statusCode;
      const disconnectMessage = error?.message || error?.toString?.() || "sem detalhes";
      errorLog(`[WHATSAPP] Conexão encerrada. Código: ${statusCode ?? "desconhecido"} | Motivo: ${disconnectMessage}`);

      // Durante o primeiro pareamento, não iniciar sockets em cascata.
      // Isso evita novas solicitações de código quando o WhatsApp fecha a conexão.
      if (!socket.authState.creds.registered && pairingRequestStarted) {
        warningLog("Pareamento inicial interrompido. Aguardando ação manual; nenhuma nova solicitação de código será feita automaticamente.");
        return;
      }

      if (error?.message?.includes("Bad MAC") || error?.toString()?.includes("Bad MAC")) {
        errorLog("Bad MAC error na desconexão detectado");
        if (badMacHandler.handleError(error, "connection.update")) {
          if (badMacHandler.hasReachedLimit()) {
            warningLog("Limite de erros Bad MAC atingido. Limpando arquivos de sessão problemáticos...");
            badMacHandler.clearProblematicSessionFiles();
            badMacHandler.resetErrorCount();
            const newSocket = await connect();
            load(newSocket);
            return;
          }
        }
      }

      if (statusCode === DisconnectReason.loggedOut) {
        if (logoutRecoveryInProgress) return;
        logoutRecoveryInProgress = true;
        warningLog("Sessão do WhatsApp não está pareada ou foi encerrada. Preparando um novo código de pareamento...");
        try {
          await resetAuthPersistence(baileysFolder);
          const newSocket = await connect();
          load(newSocket);
        } catch (resetError) {
          errorLog("Não foi possível preparar o novo pareamento: " + (resetError?.message || resetError));
        } finally {
          logoutRecoveryInProgress = false;
        }
      } else {
        switch (statusCode) {
          case DisconnectReason.badSession:
            warningLog("Sessão inválida!");
            const sessionError = new Error("Bad session detected");
            if (badMacHandler.handleError(sessionError, "badSession")) {
              if (badMacHandler.hasReachedLimit()) {
                warningLog("Limite de erros de sessão atingido. Limpando arquivos de sessão...");
                badMacHandler.clearProblematicSessionFiles();
                badMacHandler.resetErrorCount();
              }
            }
            break;
          case DisconnectReason.connectionClosed:
            warningLog("Conexão fechada!");
            break;
          case DisconnectReason.connectionLost:
            warningLog("Conexão perdida!");
            break;
          case DisconnectReason.connectionReplaced:
            warningLog("Conexão substituída!");
            break;
          case DisconnectReason.multideviceMismatch:
            warningLog("Dispositivo incompatível!");
            break;
          case DisconnectReason.forbidden:
            warningLog("Conexão proibida!");
            break;
          case DisconnectReason.restartRequired:
            infoLog('Me reinicie por favor! Digite "npm start".');
            break;
          case DisconnectReason.unavailableService:
            warningLog("Serviço indisponível!");
            break;
        }
        const newSocket = await connect();
        load(newSocket);
      }
    } else if (connection === "open") {
      clearScreenWithBanner();
      successLog("✅ Bot iniciado com sucesso!");
      successLog("Fui conectado com sucesso!");
      infoLog("Versão do WhatsApp Web: " + version.join("."));
      successLog(`✅ Estou pronto para uso! 
Verifique o prefixo, digitando a palavra "prefixo" no WhatsApp. 
O prefixo padrão definido no config.js é ${PREFIX}`);
      badMacHandler.resetErrorCount();
    } else if (connection === "connecting") {
      infoLog("Conectando...");
    } else {
      infoLog("Atualizando conexão...");
    }
  });

  socket.ev.on("creds.update", async () => {
    await saveCreds();
    await persistAuthNow(baileysFolder);
  });

  global.whatsappSocket = socket;

  if (!socket.authState.creds.registered) {
    clearScreenWithBanner();
    console.log("Informe o número do WhatsApp com país + DDD + número. Digite apenas números; o 55 será acrescentado se faltar.");
    console.log("Exemplo: 5511999999999");

    const configuredPhone = String(process.env.WHATSAPP_PHONE_NUMBER || "").trim();
    infoLog(`[CONFIG] WHATSAPP_PHONE_NUMBER carregado: ${configuredPhone ? "SIM" : "NÃO"}${configuredPhone ? ` (${onlyNumbers(configuredPhone).length} dígitos)` : ""}`);
    const phoneNumber = configuredPhone || (process.stdin.isTTY ? await question("Número: ") : "");

    if (!phoneNumber) {
      errorLog("Sessão ainda não pareada. Configure WHATSAPP_PHONE_NUMBER no Render para receber o código de pareamento nos logs.");
      throw new Error("WHATSAPP_PHONE_NUMBER não configurado para o primeiro pareamento.");
    }

    const digits = onlyNumbers(phoneNumber);
    const normalizedPhoneNumber = digits.startsWith("55") ? digits : `55${digits}`;

    if (!/^55\d{10,11}$/.test(normalizedPhoneNumber)) {
      errorLog("Número inválido! Confira o código do país, DDD e número (10 ou 11 dígitos após 55).");
      process.exit(1);
    }

    try {
      // Uma única solicitação por ciclo de inicialização. Nunca repetir automaticamente.
      pairingRequestStarted = true;
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const code = await socket.requestPairingCode(normalizedPhoneNumber);
      console.log(`Código de pareamento: ${formatPairingCode(code)}`);
    } catch (error) {
      const message = String(error?.message || error || "");
      if (/rate[- ]?overlimit|too many|rate limit/i.test(message)) {
        pairingRateLimited = true;
        errorLog("O WhatsApp aplicou um limite temporário às solicitações de pareamento (rate-overlimit). Parei as tentativas automáticas para não prolongar o bloqueio.");
        warningLog("Não reinicie o serviço repetidamente. Aguarde o limite do WhatsApp ser liberado e faça uma única tentativa manual depois.");
        // Mantém o processo vivo sem abrir outro socket nem pedir outro código.
        await new Promise(() => {});
      }
      errorLog("Não foi possível solicitar o código de pareamento. Nenhuma nova tentativa automática será feita.");
      console.error(message);
      throw error;
    }
  }

  return socket;
}