import { exec as execChild } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PREFIX, TEMP_DIR } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { getRandomName } from "../../utils/index.js";
import { errorLog } from "../../utils/logger.js";

async function extractAudio(videoPath, audioPath) {
  return new Promise((resolve, reject) => {
    execChild(
      `ffmpeg -y -i "${videoPath}" -vn -acodec copy "${audioPath}"`,
      (error) => {
        if (error) {
          errorLog(error.message);
          reject(error);
          return;
        }
        resolve(audioPath);
      }
    );
  });
}

export default {
  name: "to-mp3",
  description: "Converte vídeos para áudio MP3!",
  commands: ["to-mp3", "video2mp3", "mp3"],
  usage: `${PREFIX}to-mp3 (envie em cima de um vídeo ou responda um vídeo)`,

  handle: async ({
    isVideo,
    webMessage,
    sendWaitReact,
    sendSuccessReact,
    sendAudioFromFile,
    downloadVideo,
  }) => {
    if (!isVideo) {
      throw new InvalidParameterError(
        "Por favor, envie este comando em resposta a um vídeo ou com um vídeo anexado."
      );
    }

    await sendWaitReact();

    let videoPath;
    const audioPath = path.resolve(TEMP_DIR, getRandomName("aac"));

    try {
      videoPath = await downloadVideo(webMessage, getRandomName());
      await extractAudio(videoPath, audioPath);
      await sendAudioFromFile(audioPath);
      await sendSuccessReact();
    } finally {
      for (const file of [videoPath, audioPath]) {
        if (file) await fs.promises.rm(file, { force: true }).catch(() => {});
      }
    }
  },
};
