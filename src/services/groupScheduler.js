import { getAllActiveSchedules } from "../utils/database.js";
import { errorLog, infoLog } from "../utils/logger.js";
import fs from "node:fs";
import path from "node:path";

const SCHEDULE_MSGS_FILE = path.resolve("database", "schedule-messages.json");
const TIME_ZONE = "America/Sao_Paulo";
const CHECK_INTERVAL_MS = 15_000;

// Evita executar duas vezes a mesma ação no mesmo dia.
const lastExecutions = new Map();

function lerMensagens() {
  try {
    if (fs.existsSync(SCHEDULE_MSGS_FILE)) {
      return JSON.parse(fs.readFileSync(SCHEDULE_MSGS_FILE, "utf8"));
    }
  } catch (error) {
    errorLog(`Erro ao ler mensagens agendadas: ${error.message}`);
  }
  return {};
}

function getSaoPauloDateTime(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

async function sendCloseMessage(socket, groupId, config) {
  const text = config.boaNoiteMsg || "🌙 Boa noite! O grupo está fechado agora. Até amanhã!";

  if (config.boaNoiteImagem) {
    try {
      await socket.sendMessage(groupId, {
        image: { url: config.boaNoiteImagem },
        caption: text,
      });
      return;
    } catch (error) {
      errorLog(`Não foi possível enviar a imagem de fechamento para ${groupId}: ${error.message}`);
    }
  }

  await socket.sendMessage(groupId, { text });
}

async function processSchedule(socket, groupId, schedule, action, date, config) {
  const executionKey = `${groupId}:${action}:${date}`;
  if (lastExecutions.has(executionKey)) return;

  // A alteração de permissão é a ação principal. A mensagem não pode
  // impedir que o grupo seja fechado ou aberto.
  if (action === "close") {
    await socket.groupSettingUpdate(groupId, "announcement");
    lastExecutions.set(executionKey, true);
    infoLog(`🔒 Grupo fechado: ${groupId} às ${schedule.closeTime} (${TIME_ZONE})`);

    try {
      await sendCloseMessage(socket, groupId, config);
    } catch (error) {
      errorLog(`Grupo fechado, mas não foi possível enviar o aviso para ${groupId}: ${error.message}`);
    }
    return;
  }

  await socket.groupSettingUpdate(groupId, "not_announcement");
  lastExecutions.set(executionKey, true);
  infoLog(`🔓 Grupo aberto: ${groupId} às ${schedule.openTime} (${TIME_ZONE})`);

  try {
    await socket.sendMessage(groupId, {
      text: config.bomDiaMsg || "☀️ Bom dia! O grupo está aberto novamente. Tenham um ótimo dia!",
    });
  } catch (error) {
    errorLog(`Grupo aberto, mas não foi possível enviar o aviso para ${groupId}: ${error.message}`);
  }
}

let intervalId = null;
let isChecking = false;

export function startGroupScheduler(socket) {
  if (intervalId) clearInterval(intervalId);

  infoLog(`⏰ Agendador de grupos iniciado! Fuso horário: ${TIME_ZONE}`);

  const checkSchedules = async () => {
    if (isChecking) return;
    isChecking = true;

    try {
      const { date, time } = getSaoPauloDateTime();
      const schedules = getAllActiveSchedules();
      const mensagens = lerMensagens();

      for (const [groupId, schedule] of Object.entries(schedules)) {
        const config = mensagens[groupId] || {};

        try {
          if (schedule.closeTime === time) {
            await processSchedule(socket, groupId, schedule, "close", date, config);
          }

          if (schedule.openTime === time) {
            await processSchedule(socket, groupId, schedule, "open", date, config);
          }
        } catch (groupError) {
          errorLog(`Erro ao processar agendamento do grupo ${groupId}: ${groupError.message}`);
        }
      }
    } catch (error) {
      errorLog(`Erro no agendador: ${error.message}`);
    } finally {
      isChecking = false;
    }
  };

  // Executa imediatamente e depois verifica a cada 15 segundos.
  checkSchedules();
  intervalId = setInterval(checkSchedules, CHECK_INTERVAL_MS);
}

export function stopGroupScheduler() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  isChecking = false;
}

export function setScheduleMessage(groupId, type, message, imageUrl) {
  const mensagens = lerMensagens();
  if (!mensagens[groupId]) mensagens[groupId] = {};

  if (type === "boaNoite") {
    mensagens[groupId].boaNoiteMsg = message;
    if (imageUrl) mensagens[groupId].boaNoiteImagem = imageUrl;
  } else if (type === "bomDia") {
    mensagens[groupId].bomDiaMsg = message;
    if (imageUrl) mensagens[groupId].bomDiaImagem = imageUrl;
  }

  fs.mkdirSync(path.dirname(SCHEDULE_MSGS_FILE), { recursive: true });
  fs.writeFileSync(SCHEDULE_MSGS_FILE, JSON.stringify(mensagens, null, 2));
}
