import { PREFIX } from "../../config.js";

const games = {};
const FILES = "abcdefgh";
const ICONS = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};
const START = [
  "rnbqkbnr".split(""),
  "pppppppp".split(""),
  ...Array.from({ length: 4 }, () => Array(8).fill(null)),
  "PPPPPPPP".split(""),
  "RNBQKBNR".split(""),
];

function boardText(game) {
  const rows = game.board.map((row, index) => {
    const cells = row.map((piece) =>
      piece
        ? ICONS[piece === piece.toUpperCase() ? "w" : "b"][piece.toLowerCase()]
        : "□"
    );
    return `${8 - index}  ${cells.join("  ")}`;
  });
  const board = ["   a  b  c  d  e  f  g  h", ...rows].join("\n");
  const fence = "`".repeat(3);
  return `♟️ *XADREZ* ♟️\n\n${fence}${board}${fence}\n\n⚪ @${game.white.split("@")[0]}\n⚫ ${game.black ? "@" + game.black.split("@")[0] : "aguardando jogador"}\n\nVez: ${game.turn === "w" ? "⚪ Brancas" : "⚫ Pretas"}`;
}

function parseSquare(square) {
  if (!/^[a-h][1-8]$/i.test(square || "")) return null;
  return [8 - Number(square[1]), FILES.indexOf(square[0].toLowerCase())];
}

function isValidMove(game, from, to) {
  const [y, x] = from;
  const [Y, X] = to;
  const piece = game.board[y][x];
  const target = game.board[Y][X];

  if (!piece || (piece === piece.toUpperCase()) !== (game.turn === "w")) return false;
  if (target && (target === target.toUpperCase()) === (game.turn === "w")) return false;

  const dy = Y - y;
  const dx = X - x;
  const ay = Math.abs(dy);
  const ax = Math.abs(dx);
  const type = piece.toLowerCase();

  if (type === "p") {
    const direction = game.turn === "w" ? -1 : 1;
    const start = game.turn === "w" ? 6 : 1;
    if (dx === 0 && !target && dy === direction) return true;
    if (dx === 0 && !target && y === start && dy === 2 * direction && !game.board[y + direction][x]) return true;
    return ax === 1 && dy === direction && !!target;
  }
  if (type === "n") return (ay === 2 && ax === 1) || (ay === 1 && ax === 2);
  if (type === "k") return ay <= 1 && ax <= 1 && ay + ax > 0;
  if (type === "r" && !(dx === 0 || dy === 0)) return false;
  if (type === "b" && ay !== ax) return false;
  if (type === "q" && !(dx === 0 || dy === 0 || ay === ax)) return false;

  const stepY = Math.sign(dy);
  const stepX = Math.sign(dx);
  let currentY = y + stepY;
  let currentX = x + stepX;
  while (currentY !== Y || currentX !== X) {
    if (game.board[currentY][currentX]) return false;
    currentY += stepY;
    currentX += stepX;
  }
  return true;
}

export default {
  name: "xadrez",
  description: "Xadrez multiplayer com pecas de emoji.",
  commands: ["xadrez", "chess"],
  usage: `${PREFIX}xadrez | entrar | mover e2 e4 | sair`,

  handle: async ({ args, remoteJid, userLid, sendReply, sendErrorReply }) => {
    try {
      const normalizedArgs = (args || [])
        .flatMap((value) => String(value).trim().split(/\s+/))
        .filter(Boolean);
      const action = (normalizedArgs[0] || "").toLowerCase();
      const game = games[remoteJid];

      if (!action) {
        if (game) return sendReply(boardText(game));
        games[remoteJid] = {
          board: START.map((row) => row.slice()),
          white: userLid,
          black: null,
          turn: "w",
        };
        return sendReply(boardText(games[remoteJid]) + `\n\nOutro jogador: ${PREFIX}xadrez entrar`);
      }

      if (action === "entrar") {
        if (!game) return sendReply("Nao ha partida. Use /xadrez para comecar.");
        if (game.black) return sendReply("A partida ja tem dois jogadores.");
        if (game.white === userLid) return sendReply("Voce ja esta jogando como brancas.");
        game.black = userLid;
        return sendReply(boardText(game));
      }

      if (action === "sair" || action === "cancelar") {
        if (!game) return sendReply("Nao ha partida ativa.");
        delete games[remoteJid];
        return sendReply("♟️ Partida encerrada. Use /xadrez para comecar outra.");
      }

      if (action === "mover" || action === "jogar") {
        if (!game) return sendReply("Comece uma partida com /xadrez.");
        if (!game.black) return sendReply("Aguardando o segundo jogador: /xadrez entrar");
        if (userLid !== (game.turn === "w" ? game.white : game.black)) return sendReply("Ainda nao e sua vez!");

        const from = parseSquare(normalizedArgs[1]);
        const to = parseSquare(normalizedArgs[2]);
        if (!from || !to) return sendReply("Use: /xadrez mover e2 e4");
        if (!isValidMove(game, from, to)) return sendReply("Movimento invalido! Confira a peca e tente novamente.");

        const [y, x] = from;
        const [Y, X] = to;
        const piece = game.board[y][x];
        const captured = game.board[Y][X];
        game.board[Y][X] = piece;
        game.board[y][x] = null;

        if (piece.toLowerCase() === "p" && (Y === 0 || Y === 7)) {
          game.board[Y][X] = piece === piece.toUpperCase() ? "Q" : "q";
        }

        if (captured && captured.toLowerCase() === "k") {
          const winner = userLid;
          const finalBoard = boardText(game);
          delete games[remoteJid];
          return sendReply(`🏆 *VITORIA! @${winner.split("@")[0]} venceu!*\n\n${finalBoard}`);
        }

        game.turn = game.turn === "w" ? "b" : "w";
        return sendReply(boardText(game));
      }

      return sendReply(
        `Comandos:\n${PREFIX}xadrez — iniciar/ver tabuleiro\n${PREFIX}xadrez entrar — entrar na partida\n${PREFIX}xadrez mover e2 e4 — mover peca\n${PREFIX}xadrez sair — encerrar`
      );
    } catch (error) {
      await sendErrorReply(error.message);
    }
  },
};
