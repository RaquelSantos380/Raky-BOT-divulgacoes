import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { createAudioSticker } from "../../services/audioSticker.js";

export default {
  name: "figaudio",
  description: "Transforma um vídeo em figurinha animada com som 🔊",
  commands: ["figaudio", "figuraudio", "sticker-audio"],
  usage: `${PREFIX}figaudio (responda a um vídeo com áudio de até 10 segundos)`,

  handle: async ({
    isVideo,
    socket,
    remoteJid,
    webMessage,
    downloadVideo,
    sendWaitReact,
    sendSuccessReact,
    sendErrorReply,
  }) => {
    try {
      if (!isVideo) {
        throw new InvalidParameterError(
          "Responda a um vídeo com áudio usando /figaudio. O limite atual é de 10 segundos."
        );
      }

      await sendWaitReact();
      await createAudioSticker({
        socket,
        remoteJid,
        webMessage,
        downloadVideo,
      });
      await sendSuccessReact();
    } catch (error) {
      await sendErrorReply(error.message || "Não consegui criar a figurinha com som.");
    }
  },
};
