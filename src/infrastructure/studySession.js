import { Chess } from 'chess.js';
import { snapshot } from '../domain/study';
import { newEvaluation } from '../application/positionTree';

const key = 'chess-flix.position-tree.v1';

// Keep one PGN per distinct line. Scores and move stories can be streamed again.
export function encodeSession({ tree, review, tab, options }) {
  const studies = [];
  const indices = new Map();
  function index(study) {
    const identity = study.type + '\n' + study.start + '\n' + study.pgn;
    if (!indices.has(identity)) {
      indices.set(identity, studies.length);
      studies.push({ type: study.type, start: study.start, pgn: study.pgn });
    }
    return indices.get(identity);
  }
  const nodes = tree.nodes.map(({ parent, study, ply, label, format, tab, analysis, seen }) => ({
    parent,
    study: index(study),
    ply,
    label,
    format,
    tab,
    analysis, seen: Boolean(seen),
  }));
  return JSON.stringify({
    nodes,
    studies,
    active: tree.active,
    order: tree.order,
    options,
    tab,
    cursor: {
      study: index(review.study),
      ply: review.clock.ply,
      format: review.format,
      speed: review.clock.speed,
      orientation: review.orientation,
    },
  });
}

export function decodeSession(text) {
  if (!text) return null;
  const data = JSON.parse(text);
  const studies = data.studies.map(({ start, pgn, type }) => {
    const game = new Chess(start);
    if (pgn) game.loadPgn(pgn);
    return snapshot(game, type);
  });
  const nodes = [];
  function lineAt(index, ply) {
    const study = studies[index];
    if (!study || !Number.isInteger(ply) || ply < 0 || ply > study.history.length)
      throw Error('Invalid snapshot');
    return study;
  }
  for (const record of data.nodes) {
    const id = nodes.length;
    const parent = nodes[record.parent];
    if (id === 0 ? record.parent !== null : !parent) throw Error('Invalid snapshot parent');
    const analysis = record.analysis.pending
      ? {
          ...record.analysis,
          pending: false,
          finished: false,
          error: 'Analyze again to finish the interrupted search.',
        }
      : record.analysis;
    const node = {
      ...record,
      id,
      seen: record.seen ?? id === data.active,
      study: lineAt(record.study, record.ply),
      level: parent ? parent.level + 1 : 0,
      children: [],
      evaluation: newEvaluation(),
      analysis,
    };
    nodes.push(node);
    if (parent) parent.children.push(id);
  }
  if (
    (nodes.length ? !nodes[data.active] : data.active !== null) ||
    nodes.some((n) => n.analysis.entries.some((e) => nodes[e.id]?.parent !== n.id))
  ) {
    throw Error('Invalid snapshot tree');
  }
  return {
    tree: { nodes, active: data.active, order: data.order },
    tab: data.tab,
    options: data.options,
    cursor: { ...data.cursor, study: lineAt(data.cursor.study, data.cursor.ply) },
  };
}

export function readStudySession() {
  // Prefer this tab's cursor; a new tab resumes the latest saved study on this device.
  for (const storage of ['sessionStorage', 'localStorage']) {
    try {
      const session = decodeSession(window[storage].getItem(key));
      if (session) return session;
    } catch { /* Try the other store when one is unavailable or contains an older, unreadable record. */ }
  }
  return null;
}

export function writeStudySession(state) {
  const text = encodeSession(state);
  window.sessionStorage.setItem(key, text);
  window.localStorage.setItem(key, text);
}

export function listenForPageExit(notify) {
  const save = () => notify(true);
  const visibility = () => {
    if (document.visibilityState === 'hidden') save();
  };
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    window.removeEventListener('pagehide', save);
    document.removeEventListener('visibilitychange', visibility);
  };
}
