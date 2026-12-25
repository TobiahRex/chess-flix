import { current, isDraft } from '@reduxjs/toolkit';
import { samePosition } from '../domain/positionTree';

export const newEvaluation = () => ({ scores: [], stories: [], start: null, pending: true, error: '' });
export const emptyAnalysis = { entries: [], pending: false, finished: false, error: '' };
const saved = (value) => (isDraft(value) ? current(value) : value);
export const activeNode = (s) => s.tree.nodes[s.tree.active];

export function currentAnalysis(state) {
  const node = activeNode(state);
  return node && samePosition(node, state.review.study, state.review.clock.ply)
    ? node.analysis
    : emptyAnalysis;
}

function appendNode(tree, parent, study, ply, label, evaluation, format) {
  const id = tree.nodes.length;
  tree.nodes.push({
    id,
    parent,
    children: [],
    level: parent === null ? 0 : tree.nodes[parent].level + 1,
    study,
    ply,
    label,
    evaluation,
    format,
    tab: 'review', seen: false,
    analysis: emptyAnalysis,
  });
  if (parent !== null) tree.nodes[parent].children.push(id);
  return tree.nodes[id];
}

function storeReview(state) {
  const node = activeNode(state);
  if (!node) return;
  const { study, clock, format, evaluation } = state.review;
  // A later engine pass may have extended an inactive snapshot's continuation.
  if (node.study.pgn === study.pgn) node.evaluation = saved(evaluation);
  if (samePosition(node, study, clock.ply)) {
    node.tab = state.tab;
    node.format = format;
  }
}

export function capturePosition(state) {
  storeReview(state);
  const { study, clock, evaluation, format } = state.review;
  const { tree } = state;
  const parent = activeNode(state);
  if (samePosition(parent, study, clock.ply)) { parent.seen = true; return parent; }
  let node = parent?.children.map((id) => tree.nodes[id]).find((n) => samePosition(n, study, clock.ply));
  if (!node) {
    node = appendNode(
      tree,
      tree.active,
      saved(study),
      clock.ply,
      parent ? 'Review position' : 'Game',
      saved(evaluation),
      format,
    );
  }
  tree.active = node.id;
  node.seen = true;
  node.tab = state.tab;
  return node;
}

export function childPosition(state, parentId, study, ply, label) {
  const parent = state.tree.nodes[parentId];
  let child = parent.children
    .map((id) => state.tree.nodes[id])
    .find((node) => samePosition(node, study, ply));
  if (!child) {
    const base = ply - 1;
    const evaluation = {
      ...newEvaluation(),
      start: parent.evaluation.start,
      scores: parent.evaluation.scores.slice(0, base),
      stories: parent.evaluation.stories.slice(0, base),
    };
    child = appendNode(state.tree, parentId, study, ply, label, evaluation, study.type);
  }
  return child;
}

export function visitPosition(state, id) {
  const node = state.tree.nodes[id];
  if (!node) return;
  storeReview(state);
  state.tree.active = id;
  node.seen = true;
  Object.assign(state.review, {
    study: saved(node.study),
    evaluation: saved(node.evaluation),
    format: node.format,
    promotion: null,
    copyStatus: '',
  });
  state.review.clock.ply = node.ply;
  state.review.clock.playing = false;
  state.tab = node.tab;
  if (node.analysis.options) state.options = saved(node.analysis.options);
}

// A ranked first move is navigable immediately. Its continuation can arrive while the user is elsewhere.
export function receiveCandidate(state, { parentId, study, score, complete }) {
  const parent = state.tree.nodes[parentId];
  const ply = parent.ply + 1;
  const child = childPosition(state, parentId, study, ply, 'Engine line');
  const entry = parent.analysis.entries.find((item) => item.id === child.id);
  if (!entry) parent.analysis.entries.push({ id: child.id, score });
  else if (complete) entry.score = score;
  if (complete && study.pgn !== child.study.pgn) {
    const previous = child.study;
    let common = ply;
    while (
      common < previous.history.length &&
      common < study.history.length &&
      previous.history[common].lan === study.history[common].lan
    )
      common++;
    const visible =
      state.tree.active === child.id &&
      state.review.study.pgn === previous.pgn &&
      state.review.clock.ply <= common;
    const evaluation = visible ? state.review.evaluation : child.evaluation;
    const updated = {
      ...newEvaluation(),
      start: evaluation.start,
      scores: evaluation.scores.slice(0, common),
      stories: evaluation.stories.slice(0, common),
    };
    child.study = study;
    child.evaluation = updated;
    if (visible) {
      state.review.study = study;
      state.review.evaluation = updated;
    }
  }
}
