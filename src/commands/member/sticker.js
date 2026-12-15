import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { createSticker } from "../../services/sticker.js";

export default {
  name: "sticker",
  description: "Cria uma figurinha normal a partir de imagem ou vídeo",
  commands: ["s"],
  usage: `${PREFIX}s (marque ou responda a uma imagem/vídeo)`,

  handle: async (paramsHandler) => {
    const { isImage, isVideo, sendWaitReact, sendSuccessReact } = paramsHandler;

    if (!isImage && !isVideo) {
      throw new InvalidParameterError(
        "Marque uma imagem/vídeo ou responda à mídia com /s. Para vídeo, o limite é de 10 segundos."
      );
    }

    await sendWaitReact();
    await createSticker(paramsHandler);
    await sendSuccessReact();
  },
};
