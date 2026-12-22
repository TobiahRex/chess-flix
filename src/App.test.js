import { Chess } from 'chess.js';
import { branchAt, formatScore, groupMoves, moveLabel, parseStudy } from './domain/study';

test('branching keeps the played moves and original PGN headers', () => {
  const { game } = parseStudy('[White "Alice"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0');
  const branch = branchAt(game, 2);
  branch.move('Bc4');
  expect(branch.history()).toEqual(['e4', 'e5', 'Bc4']);
  expect(branch.header()).toMatchObject({ White: 'Alice', Result: '*' });
  expect(game.history()).toEqual(['e4', 'e5', 'Nf3']);
});

test('black-to-move FEN keeps its move numbers through PGN export', () => {
  const game = new Chess('7k/8/5K2/8/8/8/8/R7 b - - 0 34');
  game.move('Kh7');
  game.move('Rh1+');
  const moves = game.history({ verbose: true });
  expect(moves.map(moveLabel)).toEqual(['34… Kh7', '35. Rh1+']);
  expect(groupMoves(moves)).toEqual([{ number: 34, b: 0 }, { number: 35, w: 1 }]);
  expect(parseStudy(game.pgn()).game.fen()).toBe(game.fen());
});

test('mate distances and an unavailable score have their own display', () => {
  expect(formatScore({ type: 'cp', value: -100 })).toBe('-1.00');
  expect(formatScore({ type: 'mate', value: -1, winner: 'black' })).toBe('−M1');
  expect(formatScore({ type: 'mate', value: 0, winner: 'white' })).toBe('White wins');
  expect(formatScore(null)).toBe('—');
});

test('turning point follows the mover and ranks a newly allowed mate first', () => {
  const { turningPoint } = require('./domain/turningPoint');
  const cp = (value) => ({ type: 'cp', value });
  const history = [{ color: 'w' }, { color: 'b' }, { color: 'w' }];
  expect(turningPoint(history, { start: cp(0), scores: [cp(0), cp(200)] }).ply).toBe(2);
  expect(turningPoint(history, { start: cp(0), scores: [cp(0), cp(200), { type: 'mate', value: -1, winner: 'black' }] }).ply).toBe(3);
  expect(turningPoint(history, { start: cp(10), scores: [cp(0)] })).toBeNull();
});
