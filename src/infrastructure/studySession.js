import { Chess } from 'chess.js';
import { snapshot } from '../domain/study';
import { openDecision } from '../domain/decision';
import { captureLayer, emptyLayers } from '../application/layers';
import { newEvaluation } from '../application/positionTree';

const key = 'chess-flix.position-tree.v1';

// Keep one PGN per distinct line. Scores and move stories can be streamed again.
export function encodeSession(state) {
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
  function pack({ tree, cursor, tab, options, decision, showPath }) {
    return {
      nodes: tree.nodes.map(({ parent, study, ply, label, format, tab, analysis, seen }) => ({
        parent, study: index(study), ply, label, format, tab, analysis, seen: Boolean(seen),
      })),
      active: tree.active, order: tree.order, options, tab, showPath,
      cursor: {
        study: index(cursor.study), ply: cursor.ply, format: cursor.format,
        speed: cursor.speed, orientation: cursor.orientation,
      },
      decision: decision && { record: decision.record, side: decision.side, step: decision.step },
    };
  }
  return JSON.stringify({
    ...pack(captureLayer(state)),
    layers: {
      active: state.layers.active,
      items: state.layers.items.map(({ parent, label, session }) => ({
        parent, label, session: session && pack(session),
      })),
    },
    studies,
  });
}

function unpack(data, studies) {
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
  let decision = null;
  if (data.decision) {
    const { record, side, step } = data.decision;
    decision = openDecision(record);
    if (!decision.lines[side] || !Number.isInteger(step) || step < 0 ||
        step > decision.lines[side].study.history.length) throw Error('Invalid comparison cursor');
    Object.assign(decision, { side, step });
  }
  return {
    tree: { nodes, active: data.active, order: data.order },
    tab: data.tab, options: data.options, showPath: data.showPath, decision,
    cursor: { ...data.cursor, study: lineAt(data.cursor.study, data.cursor.ply) },
  };
}

export function decodeSession(text) {
  if (!text) return null;
  const data = JSON.parse(text);
  const studies = data.studies.map(({ start, pgn, type }) => {
    const game = new Chess(start);
    if (pgn) game.loadPgn(pgn);
    return snapshot(game, type);
  });
  const current = unpack(data, studies);
  if (!data.layers) return { ...current, layers: emptyLayers() };
  const { active, items } = data.layers;
  if (!Number.isInteger(active) || !items[active]) throw Error('Invalid active layer');
  const layers = items.map(({ parent, label, session }, id) => {
    if (id === 0 ? parent !== null : !Number.isInteger(parent) || parent < 0 || parent >= id)
      throw Error('Invalid parent layer');
    if ((id !== active) !== Boolean(session)) throw Error('Invalid saved layer');
    return { parent, label, session: session && unpack(session, studies) };
  });
  return { ...current, layers: { active, items: layers } };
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
