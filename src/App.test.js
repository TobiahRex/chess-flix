import { Chess } from 'chess.js';
import reducer, { actions } from './application/state';
import { branchAt, formatScore, groupMoves, moveLabel, parseStudy, snapshot } from './domain/study';

test('branching keeps the played moves and original PGN headers', () => {
  const { game } = parseStudy('[White "Alice"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0');
  const branch = branchAt(snapshot(game, 'pgn'), 2);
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

test('playing a branch retains the evaluated prefix, board identity and playback preferences', () => {
  const { game } = parseStudy('1. e4 e5 2. Nf3');
  const study = snapshot(game, 'pgn');
  let state = reducer(undefined, actions.opened({ study, ply: 2 }));
  const revision = state.review.revision;
  state = reducer(state, actions.speed({ id: 'review', value: 0.5 }));
  state = reducer(state, actions.format('fen'));
  for (const [index, value] of [24, 10, 32].entries()) {
    state = reducer(state, actions.plyReceived({ index, score: { type: 'cp', value }, story: { title: String(index) } }));
  }
  const branch = branchAt(study, 2);
  const move = branch.move('Bc4');
  state = reducer(state, actions.movePlayed({ move, pgn: branch.pgn(), headers: branch.header() }));
  expect(state.review.study.history.map((item) => item.san)).toEqual(['e4', 'e5', 'Bc4']);
  expect(state.review.evaluation.scores.map((s) => s.value)).toEqual([24, 10]);
  expect(state.review.evaluation.stories.map((s) => s.title)).toEqual(['0', '1']);
  expect(state.review).toMatchObject({ revision, clock: { ply: 3, speed: 0.5, playing: false }, format: 'fen' });
});

test('returning from a nested line restores the original game, cursor, and analysis', () => {
  const { game } = parseStudy('1. e4 e5 2. Nf3');
  const study = snapshot(game, 'pgn');
  let state = reducer(undefined, actions.opened({ study, ply: 2 }));
  state = reducer(state, actions.tab('lines'));
  state = reducer(state, actions.linesStarted());
  state = reducer(state, actions.candidates([{ history: [{ san: 'Bc4' }] }]));
  state = reducer(state, actions.plyReceived({ index: 0, score: { type: 'cp', value: 24 } }));
  const original = state;

  const line = branchAt(study, 2);
  const move = line.move('Bc4');
  state = reducer(state, actions.movePlayed({ move, pgn: line.pgn(), headers: line.header() }));
  line.move('Nc6');
  state = reducer(state, actions.branchOpened({ study: snapshot(line, 'pgn'), base: 3, label: 'Engine reply' }));
  state = reducer(state, actions.evalFinished());
  state = reducer(state, actions.returned());

  expect(state.review.study).toEqual(original.review.study);
  expect(state.review.evaluation).toEqual(original.review.evaluation);
  expect(state.review.clock).toEqual(original.review.clock);
  expect(state.review.origin).toBeNull();
  expect(state.lines).toEqual(original.lines);
  expect(state.tab).toBe('lines');
});
