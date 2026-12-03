import fs from "node:fs";
import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { getRandomName } from "../../utils/index.js";

export default {
  name: "audiofig",
  description: "Transforma um áudio em uma mensagem de voz fácil de compartilhar.",
  commands: ["audiofig", "figaudio", "figuraudio"],
  usage: `${PREFIX}audiofig (responda a um áudio ou envie o comando junto dele)`,

  /**
   * Converte o áudio recebido em uma nota de voz do WhatsApp.
   * O WhatsApp não possui um formato nativo de figurinha com som;
   * por isso, o resultado é enviado como mensagem de voz (PTT).
   */
  handle: async ({
    isAudio,
    webMessage,
    downloadAudio,
    sendWaitReact,
    sendSuccessReact,
    sendAudioFromFile,
  }) => {
    if (!isAudio) {
      throw new InvalidParameterError(
        "Envie um áudio ou responda a um áudio com o comando !audiofig."
      );
    }

    await sendWaitReact();

    let audioPath;

    try {
      audioPath = await downloadAudio(webMessage, getRandomName());

      if (!audioPath || !fs.existsSync(audioPath)) {
        throw new Error("Não foi possível baixar o áudio recebido.");
      }

      // Envia como PTT, exibido pelo WhatsApp no formato de nota de voz.
      await sendAudioFromFile(audioPath, true);
      await sendSuccessReact();
    } finally {
      if (audioPath && fs.existsSync(audioPath)) {
        fs.unlinkSync(audioPath);
      }
    }
  },
};
