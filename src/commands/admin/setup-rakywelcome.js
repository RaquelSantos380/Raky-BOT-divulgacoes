import { PREFIX } from "../../config.js";
import {
  setWelcomeMessage,
  setWelcomeRules,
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
  description: "Configura a mensagem de boas-vindas do Raky Center Resenhudo, sem mensagem de regras.",
  commands: ["setup-rakywelcome", "setuprakywelcome", "rakywelcome"],
  usage: `${PREFIX}setup-rakywelcome`,

  handle: async ({ remoteJid, sendSuccessReact, sendReply }) => {
    if (!remoteJid?.endsWith("@g.us")) {
      return sendReply("❌ Este comando só pode ser usado dentro do grupo.");
    }

    setWelcomeMessage(remoteJid, MENSAGEM_BOAS_VINDAS);
    // Limpa as regras personalizadas para que apenas a mensagem principal seja enviada.
    setWelcomeRules(remoteJid, "");
    activateWelcomeGroup(remoteJid);

    await sendSuccessReact();
    return sendReply(
      "✅ *Boas-vindas configuradas neste grupo!*\n\n" +
      "💬 Mensagem principal: OK\n" +
      "📖 Mensagem separada de regras: DESATIVADA\n" +
      "🟢 Welcome: ATIVADO\n\n" +
      "A mensagem será enviada quando alguém entrar neste grupo."
    );
  },
};
