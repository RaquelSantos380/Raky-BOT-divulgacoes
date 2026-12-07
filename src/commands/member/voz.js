import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PREFIX, TEMP_DIR } from "../../config.js";
import { getRandomName } from "../../utils/index.js";

const execFileAsync = promisify(execFile);
const EFFECTS = {
  robo: "aecho=0.8:0.9:35:0.6,tremolo=f=28:d=0.75,acrusher=bits=10:mix=0.35",
  robot: "aecho=0.8:0.9:35:0.6,tremolo=f=28:d=0.75,acrusher=bits=10:mix=0.35",
  grave: "asetrate=36000,aresample=48000,atempo=1.22",
  fina: "asetrate=56000,aresample=48000,atempo=0.857",
  lenta: "atempo=0.75",
  rapida: "atempo=1.35",
  rápida: "atempo=1.35",
};

export default {
  name: "voz",
  description: "Aplica efeitos engraçados em um áudio.",
  commands: ["voz", "efeito-voz"],
  usage: `${PREFIX}voz robo/grave/fina/lenta/rapida (envie ou responda um áudio)`,

  handle: async ({
    args,
    isAudio,
    webMessage,
    downloadAudio,
    sendWaitReply,
    sendAudioFromFile,
    sendErrorReply,
  }) => {
    if (!isAudio) {
      return sendErrorReply(
        `Envie um áudio junto com o comando ou responda a um áudio.\nExemplo: ${PREFIX}voz robo`
      );
    }

    const selected = (args[0] || "robo").toLocaleLowerCase("pt-BR");
    const filter = EFFECTS[selected];
    if (!filter) {
      return sendErrorReply("Efeito não reconhecido. Use: robo, grave, fina, lenta ou rapida.");
    }

    let inputPath;
    let outputPath;
    try {
      await sendWaitReply("Preparando o efeito de voz...");
      inputPath = await downloadAudio(webMessage, getRandomName());
      if (!inputPath || !fs.existsSync(inputPath)) {
        throw new Error("Não consegui baixar o áudio enviado.");
      }
      const stats = await fs.promises.stat(inputPath);
      if (stats.size > 15 * 1024 * 1024) {
        throw new Error("O áudio precisa ter no máximo 15 MB.");
      }

      const probe = await execFileAsync("ffprobe", [
        "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", inputPath,
      ], { timeout: 15_000, maxBuffer: 1024 * 1024 });
      const duration = Number(probe.stdout.trim());
      if (!Number.isFinite(duration) || duration <= 0 || duration > 60) {
        throw new Error("O áudio precisa ter até 60 segundos.");
      }

      outputPath = path.resolve(TEMP_DIR, getRandomName("wav"));
      await execFileAsync("ffmpeg", [
        "-hide_banner", "-loglevel", "error", "-y",
        "-i", inputPath, "-vn", "-af", filter,
        "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le",
        "-t", "60", outputPath,
      ], { timeout: 60_000, maxBuffer: 2 * 1024 * 1024 });

      await sendAudioFromFile(outputPath, true);
    } catch (error) {
      console.error("[VOZ]", error.message);
      await sendErrorReply(error.message || "Não consegui transformar esse áudio.");
    } finally {
      for (const file of [inputPath, outputPath]) {
        if (file && fs.existsSync(file)) {
          try { fs.unlinkSync(file); } catch {}
        }
      }
    }
  },
};
