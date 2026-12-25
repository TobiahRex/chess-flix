import { Chess } from 'chess.js';
import { emptyTree } from '../domain/positionTree';
import { moveLabel, positionAt, snapshot } from '../domain/study';
import { newEvaluation } from './positionTree';

export const emptyLayers = () => ({
  active: 0,
  items: [{ parent: null, label: 'Main study', session: null }],
});

export const displayedStudy = (s) => s.decision?.lines[s.decision.side].study ?? s.review.study;
export const displayedPly = (s) => s.decision?.step ?? s.review.clock.ply;

export function captureLayer({ review, tree, tab, options, decision, showPath }) {
  return {
    tree, tab, options, decision, showPath,
    cursor: {
      study: review.study, ply: review.clock.ply, speed: review.clock.speed,
      orientation: review.orientation, format: review.format, evaluation: review.evaluation,
    },
  };
}

export function restoreLayer(state, session) {
  const { tree, cursor, tab, options, decision = null, showPath = true } = session;
  Object.assign(state, { tree, tab, options, decision, showPath, reading: {} });
  Object.assign(state.review, {
    study: cursor.study,
    format: cursor.format,
    orientation: cursor.orientation,
    clock: { ply: cursor.ply, speed: cursor.speed, playing: false },
    evaluation: cursor.evaluation ?? newEvaluation(),
    promotion: null, copyStatus: '',
  });
}

function leaveLayer(state) {
  // Switching layers cancels their in-flight searches. Completed lines remain navigable.
  for (const node of state.tree.nodes) {
    if (node.analysis.pending) {
      Object.assign(node.analysis, {
        pending: false, finished: false, error: 'Analyze again to finish the interrupted search.',
      });
    }
  }
  state.layers.items[state.layers.active].session = captureLayer(state);
}

export function forkLayer(state) {
  const study = displayedStudy(state);
  const ply = displayedPly(state);
  const fen = positionAt(study, ply);
  const from = ply ? 'after ' + moveLabel(study.history[ply - 1]) : 'at start';
  const parent = state.layers.active;
  const id = state.layers.items.length;
  leaveLayer(state);
  state.layers.items.push({ parent, label: 'Fork ' + id + ' · ' + from, session: null });
  state.layers.active = id;
  restoreLayer(state, {
    tree: emptyTree(), tab: 'review', options: state.options, showPath: state.showPath,
    cursor: {
      study: snapshot(new Chess(fen), 'fen'), ply: 0, format: 'fen',
      speed: state.review.clock.speed, orientation: state.review.orientation,
    },
  });
}

export function selectLayer(state, { payload: id }) {
  const target = state.layers.items[id];
  if (!target?.session || id === state.layers.active) return;
  leaveLayer(state);
  restoreLayer(state, target.session);
  target.session = null;
  state.layers.active = id;
}
