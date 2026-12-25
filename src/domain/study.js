import { Chess, validateFen } from 'chess.js';

export function parseStudy(text) {
  const source = text.trim();
  if (validateFen(source).ok) return { game: new Chess(source), type: 'fen' };
  const game = new Chess();
  game.loadPgn(source);
  if (!game.history().length) throw new Error('That PGN does not contain any moves.');
  return { game, type: 'pgn' };
}

export function moveNumber(move) {
  return Number(move.before.split(' ')[5]);
}

export function moveLabel(move) {
  return `${moveNumber(move)}${move.color === 'w' ? '.' : '…'} ${move.san}`;
}

export function groupMoves(history) {
  const rows = [];
  history.forEach((move, index) => {
    const number = moveNumber(move);
    if (rows[rows.length - 1]?.number !== number) rows.push({ number });
    rows[rows.length - 1][move.color] = index;
  });
  return rows;
}

export function formatScore(score) {
  if (!score) return '—';
  if (score.type === 'mate') {
    if (score.value === 0) return score.winner === 'white' ? 'White wins' : 'Black wins';
    return `${score.winner === 'white' ? '+' : '−'}M${Math.abs(score.value)}`;
  }
  return `${score.value > 0 ? '+' : ''}${(score.value / 100).toFixed(2)}`;
}

// Keep the played prefix, original setup, and annotations when branching from a move.
export function branchAt(study, ply) {
  const branch = gameFromStudy(study);
  let remaining = study.history.length - ply;
  while (remaining-- > 0) branch.undo();
  branch.header('Result', '*');
  branch.removeHeader('Termination');
  return branch;
}

export function snapshot(game, type) {
  const history = game.history({ verbose: true });
  return {
    history,
    type,
    headers: { ...game.header() },
    pgn: game.pgn(),
    start: history[0]?.before || game.fen(),
  };
}

export function positionAt(study, ply) {
  return study.history[ply - 1]?.after || study.start;
}

export function gameFromStudy(study) {
  const game = new Chess(study.start);
  if (study.pgn) game.loadPgn(study.pgn);
  return game;
}

export function gameTitle(study) {
  const { White, Black, WhiteElo, BlackElo, Event } = study.headers;
  if (White && Black && White !== '?' && Black !== '?') {
    const player = (name, rating) => (rating && rating !== '?' ? name + ' (' + rating + ')' : name);
    return player(White, WhiteElo) + ' vs. ' + player(Black, BlackElo);
  }
  return Event && Event !== '?' ? Event : study.history.length ? 'Game study' : 'New position';
}
