import fs from "node:fs";
import { PREFIX } from "../../config.js";
import {
  setWelcomeMessage,
  setWelcomeRules,
  setWelcomeImage,
  activateWelcomeGroup,
} from "../../utils/database.js";

const MENSAGEM_BOAS_VINDAS = `━━━━━━━ •🌸• ━━━━━━━

💬 *Seja Bem-vindo(a) Ao Raky Center Resenhudo* 💬
~
📖 *Por favor, leia as regras para manter um ambiente respeitoso.*
❔ *Em caso de dúvidas, sinta-se à vontade para falar com os ADM's.*

*Divirtam-se* 🥰✨

━━━━━━━ •🌻• ━━━━━━━`;

export default {
  name: "setup-rakywelcome",
  description: "Configura a mensagem e a imagem padrão de boas-vindas do Raky Center Resenhudo.",
  commands: ["setup-rakywelcome", "setuprakywelcome", "rakywelcome"],
  usage: `${PREFIX}setup-rakywelcome`,

  handle: async ({ remoteJid, sendSuccessReact, sendReply }) => {
    if (!remoteJid?.endsWith("@g.us")) {
      return sendReply("❌ Este comando só pode ser usado dentro do grupo.");
    }

    const imagePath = "assets/raky-center-welcome.png";
    if (!fs.existsSync(imagePath)) {
      return sendReply("❌ Não encontrei a imagem padrão de boas-vindas no servidor.");
    }

    const imageBase64 = fs.readFileSync(imagePath).toString("base64");
    setWelcomeMessage(remoteJid, MENSAGEM_BOAS_VINDAS);
    setWelcomeRules(remoteJid, "");
    setWelcomeImage(remoteJid, imageBase64);
    activateWelcomeGroup(remoteJid);

    await sendSuccessReact();
    return sendReply(
      "✅ *Boas-vindas configuradas neste grupo!*\n\n" +
      "🖼️ Imagem padrão: ATIVADA\n" +
      "💬 Mensagem principal: OK\n" +
      "📖 Mensagem separada de regras: DESATIVADA\n" +
      "🟢 Welcome: ATIVADO\n\n" +
      "A imagem e a mensagem serão enviadas automaticamente quando alguém entrar."
    );
  },
};
