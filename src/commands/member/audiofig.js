import { InvalidParameterError } from "../../errors/index.js";
import { createAudioSticker } from "../../services/audioSticker.js";

export default {
  name: "audiofig",
  description: "Cria uma figurinha animada com o áudio original de um vídeo.",
  commands: ["audiofig", "figaudio", "figuraudio"],
  usage: "/figaudio (responda a um vídeo)",

  handle: async ({
    isVideo,
    isReply,
    webMessage,
    socket,
    remoteJid,
    downloadVideo,
    sendWaitReact,
    sendSuccessReact,
  }) => {
    if (!isVideo || !isReply) {
      throw new InvalidParameterError(
        "Responda diretamente a uma mensagem de vídeo com /figaudio."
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
  },
};
