import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  addBlockedWord,
  removeBlockedWord,
  getBlockedWords,
  isActiveBlockWords,
  activateBlockWords,
  deactivateBlockWords,
} from "../../utils/database.js";

const PALAVRAS_PADRAO = [
  "caralho", "caralhos",
  "porra", "porras", "poha", "poarr",
  "desgraca", "desgraçado", "desgraçada", "desgracado", "desgracada",
  "fdp",
  "filho da puta", "filha da puta", "filho de rapariga", "filha de rapariga", "fdp do crl",
  "arrombado", "arrombada",
  "buceta", "bct", "bucetinha", "xereca",
  "bosta", "merda", "merdas",
  "cacete", "cacetes",
  "puta", "putas", "putinha",
  "viada", "viados", "viadas", "viadinho", "viadão",
  "bicha", "bichas", "baitola", "baitolas",
  "otario", "otária", "otarios", "otarias", "otário", "pika", "piroca", "piroka", "pinto", "pauzudo", "pauzuda",
  "rola", "roludo", "roluda", "buceta", "bct", "xereca", "xota", "xoxota",
  "teta", "tetas", "seios",
  "cuzinho", "cuzão", "dar o cu", "comer o cu", "comi o cu",
  "chupa", "chupar", "chupeta", "mamar", "mamada",
  "gozar", "gozei", "gozou", "gozo",
  "punheta", "punhetinha", "punheteiro", "bronha",
  "transar", "transa", "trepar", "trepada",
  "siririca", "masturbar", "masturbação",
  "cuzão", "cusão", "cuzuda",
  "pirocudo", "pirocuda", "roludo", "roluda",
  "cacete",
  "viado", "viadinho", "baitola",
  "sapatão", "sapatona", "traveco", "travesti",
  "prostituta", "prostituto", "garota de programa", "garoto de programa",
  "babaca", "babacas", "babacaozinho",
  "idiota", "idiotas",
  "imbecil", "imbecis",
  "cretino", "cretina", "cretinos", "cretinas",
  "vadia", "vadias", "vadiaozinha",
  "vagabundo", "vagabunda", "vagabundos", "vagabundas",
  "desgraçada", "desgraçado",
  "piranha", "piranhas", "piranhuda",
  "corno", "corna", "cornos", "cornas",
  "escrota", "escrotos", "escrotas",
  "trouxa", "trouxas",
  "fudido", "fudida", "fudidos", "fudidas",
  "foder", "foda-se", "fodase", "fuder",
  "vsf", "vai se fuder", "vai se foder",
  "tnc", "tomar no cu", "tomar no cú", "tomanocu", "tmnc", "tomarnocu",
  "vtnc", "vaitomanocu", "vai tnc",
  "seu lixo", "sua lixo", "você é um lixo", "lixo humano",
  "retardado", "retardada",
  "demente",
  "safada",
  "cara de pau",
  "puta que pariu", "puta merda", "putaria",
  "filho do caralho", "filha do caralho", "filho da mãe", "filha da mãe",
  "pqp", "krl", "krlh", "crl", "crlh", "prr", "p0rra",
  "vsfd", "vai pra merda", "vai pra puta que pariu",
  "vai tomar no rabo", "vai se lascar", "vai se ferrar", "vai pro inferno",
  "pau no cu", "enfia no cu", "enfiar no cu",
  "chifrudo", "chifruda", "cornudo", "corno manso",
  "fracassado", "fracassada", "nojento", "nojenta", "imundo", "imunda",
  "escroto", "escrotice", "bostão", "bostinha", "merdinha", "merdeiro",
  "babacão", "fuleiro", "fuleira", "cretinice", "canalha", "patife",
  "pilantra", "miserável", "malparido", "malparida",
  "sem vergonha", "fudendo", "fudeu", "fude", "f0da", "f0dase",
  "fodendo", "mongoloide", "desgraçar",
];

export default {
  name: "bloquear-palavra",
  description: "Bloqueia palavras proibidas no grupo.",
  commands: ["bloquear-palavra", "blockword", "bp", "palavra-proibida"],
  usage: `${PREFIX}bloquear-palavra (1/0)\n${PREFIX}bloquear-palavra add | palavra\n${PREFIX}bloquear-palavra remove | palavra\n${PREFIX}bloquear-palavra list`,

  handle: async ({ args, remoteJid, sendReply, sendErrorReply, sendSuccessReact }) => {
    try {
      if (!args.length) {
        const isActive = isActiveBlockWords(remoteJid);
        const status = isActive ? "ATIVADO" : "DESATIVADO";
        const words = getBlockedWords(remoteJid);
        const todas = [...new Set([...PALAVRAS_PADRAO, ...words])];

        return sendReply(
          `🚫 *Bloqueio de Palavras*\n\nStatus: ${status}\nPalavras: ${todas.join(", ") || "Nenhuma"}\n\n` +
          `• ${PREFIX}bloquear-palavra 1\n• ${PREFIX}bloquear-palavra 0\n` +
          `• ${PREFIX}bloquear-palavra add | palavra\n• ${PREFIX}bloquear-palavra remove | palavra\n` +
          `• ${PREFIX}bloquear-palavra list\n\n📌 ${PALAVRAS_PADRAO.length} palavrões já inclusos por padrão!`
        );
      }

      const action = args[0].toLowerCase();

      if (action === "1" || action === "on") {
        activateBlockWords(remoteJid);
        for (const palavra of PALAVRAS_PADRAO) addBlockedWord(remoteJid, palavra);
        await sendSuccessReact();
        return sendReply(`🚫 *Bloqueio de palavras ATIVADO!*\n${PALAVRAS_PADRAO.length} palavrões já foram adicionados.`);
      }

      if (action === "0" || action === "off") {
        deactivateBlockWords(remoteJid);
        await sendSuccessReact();
        return sendReply("🚫 *Bloqueio de palavras DESATIVADO!*");
      }

      if (action === "add" || action === "adicionar") {
        const word = args.slice(1).join(" ").toLowerCase().trim();
        if (!word) throw new InvalidParameterError("Digite a palavra!\nEx: /bp add | boboca");
        addBlockedWord(remoteJid, word);
        await sendSuccessReact();
        return sendReply(`✅ Palavra "${word}" bloqueada!`);
      }

      if (action === "remove" || action === "remover" || action === "del") {
        const word = args.slice(1).join(" ").toLowerCase().trim();
        if (!word) throw new InvalidParameterError("Digite a palavra!\nEx: /bp remove | boboca");
        removeBlockedWord(remoteJid, word);
        await sendSuccessReact();
        return sendReply(`✅ Palavra "${word}" removida!`);
      }

      if (action === "list" || action === "lista") {
        const words = getBlockedWords(remoteJid);
        const todas = [...new Set([...PALAVRAS_PADRAO, ...words])];
        if (!todas.length) return sendReply("Nenhuma palavra bloqueada.");
        return sendReply(`🚫 *Palavras bloqueadas:*\n${todas.join("\n")}`);
      }

      throw new InvalidParameterError("Use: 1, 0, add, remove ou list");
    } catch (error) {
      await sendErrorReply(error.message);
    }
  },
};
