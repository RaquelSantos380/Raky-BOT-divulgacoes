import fs from "node:fs";
import path from "node:path";

const REST_URL = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_KEY = "raky-bot-divulgacoes:baileys-auth";
const PERSIST_DEBOUNCE_MS = 5000;

let initializationPromise;
let watcher;
let persistTimer;
let persistQueue = Promise.resolve();
let lastSnapshot;

function isConfigured() {
  return Boolean(REST_URL && REST_TOKEN);
}

async function redisRequest(command, body) {
  const response = await fetch(`${REST_URL}/${command}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${REST_TOKEN}`,
      ...(body === undefined ? {} : { "Content-Type": "text/plain; charset=utf-8" }),
    },
    ...(body === undefined ? {} : { body }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    let detail = "";
    if (errorText) {
      try {
        const parsed = JSON.parse(errorText);
        detail = parsed.error || parsed.message || errorText;
      } catch {
        detail = errorText;
      }
    }
    // Exibe a explicação devolvida pelo Upstash, sem registrar URL ou token.
    const safeDetail = String(detail).replace(/Bearer\s+\S+/gi, "[token ocultado]").slice(0, 300);
    throw new Error(`Upstash respondeu HTTP ${response.status}${safeDetail ? `: ${safeDetail}` : ""}`);
  }

  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function readLocalFiles(folder) {
  const files = {};
  const entries = await fs.promises.readdir(folder, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filePath = path.join(folder, entry.name);
    files[entry.name] = (await fs.promises.readFile(filePath)).toString("base64");
  }

  return files;
}

function serializeSnapshot(files) {
  const orderedFiles = Object.fromEntries(
    Object.keys(files).sort().map((name) => [name, files[name]])
  );
  return JSON.stringify({ version: 1, files: orderedFiles });
}

async function saveSnapshot(folder) {
  if (!isConfigured()) return;

  const files = await readLocalFiles(folder);
  if (Object.keys(files).length === 0) return;

  const snapshot = serializeSnapshot(files);

  // Não transfere novamente a sessão se nenhum arquivo mudou.
  if (snapshot === lastSnapshot) return;

  await redisRequest(`set/${encodeURIComponent(REDIS_KEY)}`, snapshot);
  lastSnapshot = snapshot;
}

function queueSnapshot(folder) {
  if (!isConfigured()) return;

  // Agrupa alterações próximas em uma única gravação.
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistQueue = persistQueue
      .then(() => saveSnapshot(folder))
      .catch((error) => {
        console.error("[AUTH STORAGE] Não foi possível salvar a sessão externa:", error.message);
      });
  }, PERSIST_DEBOUNCE_MS);
}

function startWatcher(folder) {
  if (watcher || !isConfigured()) return;

  watcher = fs.watch(folder, { persistent: false }, () => queueSnapshot(folder));
  watcher.on("error", (error) => {
    console.error("[AUTH STORAGE] Monitoramento da sessão falhou:", error.message);
  });
}

export async function initializeAuthPersistence(folder) {
  if (initializationPromise) return initializationPromise;

  initializationPromise = (async () => {
    await fs.promises.mkdir(folder, { recursive: true });

    if (!isConfigured()) {
      console.warn("[AUTH STORAGE] Upstash não configurado. A sessão ficará apenas no disco temporário do Render.");
      return false;
    }

    try {
      const stored = await redisRequest(`get/${encodeURIComponent(REDIS_KEY)}`);

      if (stored) {
        const snapshot = typeof stored === "string" ? JSON.parse(stored) : stored;
        if (snapshot?.version !== 1 || !snapshot.files || typeof snapshot.files !== "object") {
          throw new Error("Formato da sessão externa inválido; os arquivos locais foram preservados.");
        }

        const entries = await fs.promises.readdir(folder, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isFile()) {
            await fs.promises.rm(path.join(folder, entry.name), { force: true });
          }
        }

        for (const [name, encoded] of Object.entries(snapshot.files)) {
          if (name !== path.basename(name) || typeof encoded !== "string") continue;
          await fs.promises.writeFile(path.join(folder, name), Buffer.from(encoded, "base64"));
        }

        lastSnapshot = serializeSnapshot(snapshot.files);
        console.log("[AUTH STORAGE] Sessão recuperada do armazenamento externo.");
      } else {
        await saveSnapshot(folder);
        console.log("[AUTH STORAGE] Nenhuma sessão remota anterior; sessão local inicializada, se disponível.");
      }

      startWatcher(folder);
      return true;
    } catch (error) {
      initializationPromise = undefined;
      console.error("[AUTH STORAGE] Falha ao recuperar a sessão. Conexão interrompida por segurança:", error.message);
      throw error;
    }
  })();

  return initializationPromise;
}

export async function resetAuthPersistence(folder) {
  clearTimeout(persistTimer);
  await persistQueue.catch(() => {});

  if (watcher) {
    watcher.close();
    watcher = undefined;
  }

  if (isConfigured()) {
    await redisRequest(`del/${encodeURIComponent(REDIS_KEY)}`);
  }

  await fs.promises.mkdir(folder, { recursive: true });
  const entries = await fs.promises.readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile()) {
      await fs.promises.rm(path.join(folder, entry.name), { force: true });
    }
  }

  initializationPromise = undefined;
  lastSnapshot = undefined;
  persistQueue = Promise.resolve();
  console.log("[AUTH STORAGE] Sessão antiga removida; pronto para novo pareamento.");
}

export async function persistAuthNow(folder) {
  // A gravação é agendada junto com o monitor de arquivos, em vez de
  // enviar uma cópia completa imediatamente a cada evento creds.update.
  queueSnapshot(folder);
}
