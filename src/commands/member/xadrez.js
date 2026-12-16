import { PREFIX } from "../../config.js";

const games = {};
const FILES = "abcdefgh";
const ICONS = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};
const START = [
  "rnbqkbnr".split(""), "pppppppp".split(""),
  Array(8).fill(null), Array(8).fill(null), Array(8).fill(null), Array(8).fill(null),
  "PPPPPPPP".split(""), "RNBQKBNR".split(""),
];

function boardText(g) {
  // Bloco monoespaçado: mantém as oito colunas alinhadas no WhatsApp.
  const rows = g.board.map((row, y) =>
    `${8-y}  ${row.map(p => p ? ICONS[p === p.toUpperCase() ? "w" : "b"][p.toLowerCase()] : "□").join("  ")}`
  );
  const board = ["   a  b  c  d  e  f  g  h", ...rows].join("\n");
  const fence = String.fromCharCode(96).repeat(3);
  return `♟️ *XADREZ* ♟️\n\n${fence}${board}${fence}\n\n⚪ @${g.white.split("@")[0]}\n⚫ ${g.black ? "@"+g.black.split("@")[0] : "aguardando jogador"}\n\nVez: ${g.turn === "w" ? "⚪ Brancas" : "⚫ Pretas"}`;
}
function parse(s) {
  if (!/^[a-h][1-8]$/i.test(s || "")) return null;
  return [8 - Number(s[1]), FILES.indexOf(s[0].toLowerCase())];
}
function valid(g, from, to) {
  const [y,x] = from, [Y,X] = to, p = g.board[y][x], target = g.board[Y][X];
  if (!p || (p === p.toUpperCase()) !== (g.turn === "w")) return false;
  if (target && (target === target.toUpperCase()) === (g.turn === "w")) return false;
  const dy=Y-y, dx=X-x, a=Math.abs(dy), b=Math.abs(dx), type=p.toLowerCase();
  if (type==="p") {
    const dir=g.turn==="w"?-1:1, start=g.turn==="w"?6:1;
    if (dx===0 && !target && dy===dir) return true;
    if (dx===0 && !target && y===start && dy===2*dir && !g.board[y+dir][x]) return true;
    return b===1 && dy===dir && !!target;
  }
  if (type==="n") return (a===2&&b===1)||(a===1&&b===2);
  if (type==="k") return a<=1&&b<=1&&(a+b>0);
  if (type==="r" && !(dx===0||dy===0)) return false;
  if (type==="b" && a!==b) return false;
  if (type==="q" && !(dx===0||dy===0||a===b)) return false;
  const sy=Math.sign(dy), sx=Math.sign(dx);
  let cy=y+sy,cx=x+sx;
  while(cy!==Y||cx!==X){if(g.board[cy][cx])return false;cy+=sy;cx+=sx;}
  return true;
}
export default {
  name:"xadrez", description:"Xadrez multiplayer com peças de emoji.",
  commands:["xadrez","chess"], usage:`${PREFIX}xadrez | entrar | mover e2 e4 | sair`,
  handle: async ({args,remoteJid,userLid,sendReply,sendErrorReply}) => {
    try {
      const normalizedArgs = (args || []).flatMap(value => String(value).trim().split(/\\s+/)).filter(Boolean);\n      const action=(normalizedArgs[0]||"").toLowerCase(), g=games[remoteJid];
      if (!action) {
        if (g) return sendReply(boardText(g));
        games[remoteJid]={board:START.map(r=>r.slice()),white:userLid,black:null,turn:"w"};
        return sendReply(boardText(games[remoteJid])+ `\n\nOutro jogador: ${PREFIX}xadrez entrar`);
      }
      if(action==="entrar"){
        if(!g)return sendReply("Não há partida. Use /xadrez para começar.");
        if(g.black)return sendReply("A partida já tem dois jogadores.");
        if(g.white===userLid)return sendReply("Você já está jogando como brancas.");
        g.black=userLid; return sendReply(boardText(g));
      }
      if(action==="sair"||action==="cancelar"){
        if(!g)return sendReply("Não há partida ativa.");
        delete games[remoteJid]; return sendReply("♟️ Partida encerrada. Use /xadrez para começar outra.");
      }
      if(action==="mover"||action==="jogar"){
        if(!g)return sendReply("Comece uma partida com /xadrez.");
        if(!g.black)return sendReply("Aguardando o segundo jogador: /xadrez entrar");
        if(userLid!==(g.turn==="w"?g.white:g.black))return sendReply("Ainda não é sua vez!");
        const from=parse(normalizedArgs[1]),to=parse(normalizedArgs[2]);
        if(!from||!to)return sendReply("Use: /xadrez mover e2 e4");
        if(!valid(g,from,to))return sendReply("Movimento inválido! Confira a peça e tente novamente.");
        const [y,x]=from,[Y,X]=to, piece=g.board[y][x], captured=g.board[Y][X];
        g.board[Y][X]=piece;g.board[y][x]=null;
        if(piece.toLowerCase()==="p"&&(Y===0||Y===7))g.board[Y][X]=piece===piece.toUpperCase()?"Q":"q";
        if(captured&&captured.toLowerCase()==="k"){
          const winner=userLid;const final=boardText(g);
          delete games[remoteJid];
          return sendReply(`🏆 *XEQUE-MATE! Vitória de @${winner.split("@")[0]}!*\n\n${final}`);
        }
        g.turn=g.turn==="w"?"b":"w";
        return sendReply(boardText(g));
      }
      return sendReply(`Comandos:\n${PREFIX}xadrez — iniciar/ver tabuleiro\n${PREFIX}xadrez entrar — entrar na partida\n${PREFIX}xadrez mover e2 e4 — mover peça\n${PREFIX}xadrez sair — encerrar`);
    } catch(e){await sendErrorReply(e.message);}
  }
};
