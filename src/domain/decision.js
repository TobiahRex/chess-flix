import { Chess } from 'chess.js';
import { moveLabel, positionAt, snapshot } from './study';

const pieces = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const color = (turn) => turn === 'w' ? 'White' : 'Black';

function describeMove(move) {
  const side = color(move.color);
  if (move.san.includes('#')) return `${side} can end the game with the ${pieces[move.promotion || move.piece]}.`;
  if (move.san.startsWith('O-O')) return `${side} castles, bringing a rook closer to the center.`;
  let action = move.captured
    ? `takes a ${pieces[move.captured]} with the ${pieces[move.piece]} on ${move.to}`
    : `moves the ${pieces[move.piece]} to ${move.to}`;
  if (move.promotion) action += ` and promotes to a ${pieces[move.promotion]}`;
  if (move.san.includes('+')) action += ', putting the other king in check';
  return `${side} ${action}.`;
}

// Each statement compares a verifiable fact on the boards immediately after the choices.
function difference(lines) {
  const boards = lines.map(({ study }) => new Chess(study.history[0].after));
  const replies = boards.map((board) => board.moves({ verbose: true }));
  const side = color(boards[0].turn());
  for (const i of [0, 1]) {
    const { label } = lines[i];
    const other = 1 - i;
    if (boards[i].isCheckmate() && !boards[other].isCheckmate()) return `Only ${label} gives immediate checkmate.`;
    if (boards[i].isDraw() && !boards[other].isDraw()) return `${label} draws the game. The other move avoids that draw.`;
    const mate = replies[i].find((m) => m.san.endsWith('#'));
    if (mate && !replies[other].some((m) => m.san.endsWith('#'))) {
      return `After ${label}, ${side} can end the game immediately with the ${pieces[mate.promotion || mate.piece]}. After ${lines[other].label}, there is no immediate checkmate.`;
    }
  }
  for (const i of [0, 1]) {
    const capture = replies[i].find((m) => m.captured && !replies[1-i].some((r) => r.to === m.to && r.captured === m.captured));
    if (capture) return `After ${lines[i].label}, ${side} can take the ${pieces[capture.captured]} on ${capture.to}. That capture is unavailable after ${lines[1-i].label}.`;
  }
  const mover = lines[0].study.history[0].color;
  for (const square of ['d4', 'e4', 'd5', 'e5']) {
    const coverage = boards.map((board) => board.isAttacked(square, mover));
    if (coverage[0] !== coverage[1]) {
      const i = coverage[0] ? 0 : 1;
      return `With ${lines[i].label}, ${color(mover)} covers the central square ${square}. With ${lines[1-i].label}, that square is outside its reach.`;
    }
  }
  for (const i of [0, 1]) {
    const extra = replies[i].find((m) => !replies[1-i].some((r) => r.lan === m.lan));
    if (extra) return `After ${lines[i].label}, ${side} can move the ${pieces[extra.piece]} from ${extra.from} to ${extra.to}. The other choice rules out that reply.`;
  }
  return 'The opponent has the same immediate legal replies to both moves.';
}

export function makeDecision(study, base, moves, title, explanation = '') {
  const start = positionAt(study, base);
  return { id: JSON.stringify([title, start, moves]), start, moves, title, explanation, note: '' };
}

export function openDecision(record) {
  const lines = record.moves.map((moves) => {
    const game = new Chess(record.start);
    for (const move of moves) game.move(move);
    const study = snapshot(game, 'pgn');
    const [first, reply] = study.history;
    return { study, label: moveLabel(first), description: [first, reply].filter(Boolean).map(describeMove).join(' ') };
  });
  const explanation = record.explanation || difference(lines);
  return { record: { ...record, explanation, labels: lines.map((line) => line.label) }, lines, side: 0, step: 1, message: '' };
}
