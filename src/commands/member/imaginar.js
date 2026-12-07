import { PREFIX } from "../../config.js";

const IMAGE_API = "https://image.pollinations.ai/prompt/";

export default {
  name: "imaginar",
  description: "Cria uma imagem usando inteligência artificial.",
  commands: ["imaginar", "gerarimagem"],
  usage: `${PREFIX}imaginar | descreva a imagem que deseja criar`,

  handle: async ({ args, sendWaitReply, sendImageFromBuffer, sendErrorReply }) => {
    const prompt = args.join(" ").trim();
    if (prompt.length < 4) {
      return sendErrorReply(
        `Escreva como deseja a imagem. Exemplo: ${PREFIX}imaginar | um gatinho astronauta em estilo 3D`
      );
    }
    if (prompt.length > 500) {
      return sendErrorReply("A descrição pode ter no máximo 500 caracteres.");
    }

    await sendWaitReply("Estou criando sua imagem. Pode levar um pouquinho...");
    try {
      const url = new URL(encodeURIComponent(prompt), IMAGE_API);
      url.searchParams.set("width", "768");
      url.searchParams.set("height", "768");
      url.searchParams.set("model", "flux");
      url.searchParams.set("nologo", "true");
      url.searchParams.set("safe", "true");

      const response = await fetch(url, {
        signal: AbortSignal.timeout(120_000),
        headers: { Accept: "image/jpeg,image/png,image/*" },
      });
      if (!response.ok) {
        throw new Error(`O serviço de imagens respondeu com status ${response.status}.`);
      }

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.startsWith("image/")) {
        throw new Error("O serviço não retornou uma imagem. Tente novamente mais tarde.");
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      if (!buffer.length || buffer.length > 8 * 1024 * 1024) {
        throw new Error("A imagem veio vazia ou maior que o limite de envio.");
      }

      await sendImageFromBuffer(buffer, `🎨 Criado por IA\n📝 ${prompt.slice(0, 300)}`);
    } catch (error) {
      console.error("[IMAGINAR]", error.message);
      await sendErrorReply(
        "Não consegui gerar a imagem agora. O serviço gratuito pode estar ocupado; tente novamente em alguns minutos."
      );
    }
  },
};
