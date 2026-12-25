import { traverse } from './domain/positionTree';
import { activeNode } from './application/positionTree';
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

test('snapshots preserve the source position, siblings, and intermediate parents', () => {
  const makeStudy = (pgn) => snapshot(parseStudy(pgn).game, 'pgn');
  const root = makeStudy('1. e4 e5 2. Nf3');
  let state = reducer(undefined, actions.opened({ study: root, ply: 1 }));
  const apply = (action) => { state = reducer(state, action); };
  const receive = (parentId, pgn) => apply(actions.candidatesReceived([{
    parentId, study: makeStudy(pgn), score: { type: 'cp', value: 24 }, complete: true,
  }]));
  apply(actions.tab('lines'));
  apply(actions.linesStarted());
  receive(0, '1. e4 c5');
  receive(0, '1. e4 e6');
  apply(actions.visited(1));
  apply(actions.linesStarted());
  receive(1, '1. e4 c5 2. Nf3');
  receive(1, '1. e4 c5 2. Nc3');
  // Parent completion can arrive while a grandchild is selected.
  apply(actions.visited(4));
  receive(0, '1. e4 c5 2. c3');
  apply(actions.linesFinished({ parentId: 0 }));
  expect(activeNode(state).id).toBe(4);
  expect(state.review.study.history.at(-1).san).toBe('Nc3');
  apply(actions.returned());
  expect(activeNode(state).id).toBe(1);
  expect(state.review.clock.ply).toBe(2);
  expect(state.tree.nodes[1].analysis.entries.map((x) => x.id)).toEqual([3, 4]);
  apply(actions.returned());
  expect(activeNode(state).id).toBe(0);
  expect(state.review.study).toEqual(root);
  expect(state.review.clock.ply).toBe(1);
  expect(state.tab).toBe('lines');
  expect(traverse(state.tree.nodes)).toEqual([0, 1, 2, 3, 4]);
  expect(traverse(state.tree.nodes, 'depth')).toEqual([0, 1, 3, 4, 2]);
  apply(actions.linesStarted());
  receive(0, '1. e4 e6');
  expect(state.tree.nodes).toHaveLength(5);
  apply(actions.seek({ ply: 3 }));
  apply(actions.savedPosition());
  apply(actions.savedPosition());
  expect(state.tree.nodes).toHaveLength(6);
  expect(activeNode(state)).toMatchObject({ parent: 0, ply: 3 });
  apply(actions.returned());
  expect(state.review.clock.ply).toBe(1);
  apply(actions.opened({ study: root, ply: 0 }));
  expect(state.tree.nodes).toHaveLength(0);
});

test('an early candidate receives its continuation without moving the board or its descendants', () => {
  const studyOf = (pgn) => snapshot(parseStudy(pgn).game, 'pgn');
  let state = reducer(undefined, actions.opened({ study: studyOf('1. e4 e5'), ply: 1 }));
  const apply = (action) => { state = reducer(state, action); };
  const candidate = (parentId, pgn, complete) => apply(actions.candidatesReceived([{
    parentId, study: studyOf(pgn), complete, score: null,
  }]));
  apply(actions.linesStarted());
  candidate(0, '1. e4 c5', false);
  apply(actions.visited(1));
  apply(actions.linesStarted());
  candidate(1, '1. e4 c5 2. c3', false);
  candidate(0, '1. e4 c5 2. Nf3 d6', true);
  expect(activeNode(state).children).toEqual([2]);
  expect(state.review.clock.ply).toBe(2);
  expect(state.review.study.history.map((m) => m.san)).toEqual(['e4','c5','Nf3','d6']);
  apply(actions.seek({ ply: 4 }));
  apply(actions.savedPosition());
  expect(activeNode(state)).toMatchObject({ id: 3, parent: 1, level: 2, ply: 4 });
  apply(actions.visited(2));
  expect(state.review.study.history.at(-1).san).toBe('c3');
  apply(actions.returned());
  expect(state.review.clock.ply).toBe(2);
});

test('a study with no snapshots round-trips with its imported game and cursor', () => {
  const { encodeSession, decodeSession } = require('./infrastructure/studySession');
  const study = snapshot(parseStudy('1. d4 d5 2. c4').game, 'pgn');
  const state = reducer(undefined, actions.opened({ study, ply: 2 }));
  const restored = decodeSession(encodeSession(state));
  expect(restored.tree.nodes).toHaveLength(0);
  expect(restored.cursor.ply).toBe(2);
  expect(restored.cursor.study.pgn).toBe(study.pgn);
});

test('the paired lines start on the same board and can have different outcomes', () => {
  const { exampleStudy, exampleAlternative } = require('./domain/example');
  const { openDecision, makeDecision } = require('./domain/decision');
  const paired = openDecision(makeDecision(exampleStudy, 2, [['g2g4','d8h4'], exampleAlternative], 'Example'));
  expect(paired.lines.map(({ study }) => study.start)).toEqual([paired.record.start, paired.record.start]);
  expect(paired.lines[0].study.history[1].san).toBe('Qh4#');
  expect(paired.lines[1].study.history[2].san).toBe('gxh4');
  expect(paired.record.explanation).toMatch(/checkmate/);
  let state = reducer(undefined, actions.decisionOpened(paired));
  state = reducer(state, actions.decisionSide(1));
  state = reducer(state, actions.decisionStep(3));
  state = reducer(state, actions.decisionSide(0));
  expect(state.decision.step).toBe(2);
});

test('layers isolate searches and preserve independent positions through reset and reload', () => {
  const { encodeSession, decodeSession } = require('./infrastructure/studySession');
  const { currentFen } = require('./application/state');
  const game = new Chess('7k/8/5K2/8/8/8/8/R7 b - - 0 34');
  const start = game.fen();
  game.move('Kh7');
  let state = reducer(undefined, actions.opened({ study: snapshot(game, 'pgn'), ply: 1 }));
  const apply = (a) => { state = reducer(state, a); };
  apply(actions.tab('lines'));
  apply(actions.linesStarted());
  apply(actions.layerForked());
  expect(currentFen(state)).toBe(game.fen());
  expect(state.tree.nodes).toHaveLength(0);
  const child = new Chess(game.fen());
  const move = child.move('Rh1+');
  apply(actions.movePlayed({ move, pgn: child.pgn(), headers: child.header() }));
  apply(actions.savedPosition());
  apply(actions.layerForked());
  expect(currentFen(state)).toBe(child.fen());
  const restored = decodeSession(encodeSession(state));
  state = reducer(undefined, actions.resumed(restored));
  apply(actions.layerSelected(1));
  expect(currentFen(state)).toBe(child.fen());
  apply(actions.positionReset());
  expect(currentFen(state)).toBe(game.fen());
  expect(state.tree.nodes).toHaveLength(1);
  expect(state.review.study.history[0].san).toBe('Rh1+');
  apply(actions.layerSelected(0));
  expect(currentFen(state)).toBe(game.fen());
  expect(state.tab).toBe('lines');
  expect(activeNode(state).analysis).toMatchObject({ pending: false, finished: false });
  apply(actions.positionReset());
  expect(currentFen(state)).toBe(start);
  expect(state.review.study.history[0].san).toBe('Kh7');
  apply(actions.layerForked());
  expect(state.layers.items.map((l) => l.parent)).toEqual([null, 0, 1, 0]);
  expect(currentFen(state)).toBe(start);
});

test('a pre-layer autosave loads as the main study', () => {
  const { encodeSession, decodeSession } = require('./infrastructure/studySession');
  const state = reducer(undefined, actions.savedPosition());
  const old = JSON.parse(encodeSession(state));
  delete old.layers;
  const restored = reducer(undefined, actions.resumed(decodeSession(JSON.stringify(old))));
  expect(restored.layers.active).toBe(0);
  expect(restored.layers.items).toHaveLength(1);
  expect(restored.review.clock.ply).toBe(state.review.clock.ply);
  expect(restored.tree.nodes).toHaveLength(1);
});
