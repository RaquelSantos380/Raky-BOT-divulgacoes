import { PREFIX } from "../../config.js";
import { getGroupRanking } from "../../services/groupRank.js";

const MEDALS = ["🥇", "🥈", "🥉"];

export default {
  name: "rank",
  description: "Mostra os membros mais ativos do grupo.",
  commands: ["rank", "ranking"],
  usage: `${PREFIX}rank`,

  handle: async ({ remoteJid, sendReply, sendErrorReply }) => {
    if (!remoteJid?.endsWith("@g.us")) {
      return sendErrorReply("O ranking funciona dentro de grupos.");
    }

    const ranking = getGroupRanking(remoteJid, 10);
    if (!ranking.length) {
      return sendReply("🏆 Ainda não há pontos registrados neste grupo. Participem da conversa para aparecer no ranking!");
    }

    const lines = ranking.map((member, index) => {
      const medal = MEDALS[index] || `${index + 1}º`;
      return `${medal} ${member.name}\n   ⭐ ${member.points} ponto(s) • Nível ${member.level}`;
    });

    await sendReply(
      `🏆 RANKING DE ATIVIDADE\n\n${lines.join("\n\n")}\n\n💬 Ganha 1 ponto por participação, com intervalo de 30 segundos entre pontos. A cada 25 pontos, sobe um nível!`
    );
  },
};
