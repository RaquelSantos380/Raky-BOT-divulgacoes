import fs from "node:fs";
import path from "node:path";
import { DATABASE_DIR } from "../config.js";

const RANK_FILE = path.join(DATABASE_DIR, "group-rank.json");
const POINT_COOLDOWN_MS = 30_000;

function readData() {
  try {
    if (!fs.existsSync(RANK_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(RANK_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("[RANK] Não consegui ler o ranking:", error.message);
    return {};
  }
}

function saveData(data) {
  fs.mkdirSync(DATABASE_DIR, { recursive: true });
  const temporaryFile = `${RANK_FILE}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(data), "utf8");
  fs.renameSync(temporaryFile, RANK_FILE);
}

export function recordGroupMessage(groupId, userId, displayName) {
  if (!groupId?.endsWith("@g.us") || !userId) return;

  try {
    const data = readData();
    if (!data[groupId]) data[groupId] = {};
    const now = Date.now();
    const member = data[groupId][userId] || {
      name: displayName || "Membro",
      points: 0,
      lastPointAt: 0,
    };

    if (displayName) member.name = displayName;
    if (now - Number(member.lastPointAt || 0) >= POINT_COOLDOWN_MS) {
      member.points = Number(member.points || 0) + 1;
      member.lastPointAt = now;
      data[groupId][userId] = member;
      saveData(data);
    }
  } catch (error) {
    // O ranking nunca deve interromper o processamento normal das mensagens.
    console.error("[RANK] Não consegui atualizar a pontuação:", error.message);
  }
}

export function getGroupRanking(groupId, limit = 10) {
  const data = readData();
  const members = Object.entries(data[groupId] || {}).map(([id, member]) => ({
    id,
    name: member.name || "Membro",
    points: Number(member.points || 0),
    level: Math.floor(Number(member.points || 0) / 25) + 1,
  }));

  return members
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, limit);
}
