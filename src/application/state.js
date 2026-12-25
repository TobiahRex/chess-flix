import { createAction, createSlice } from '@reduxjs/toolkit';
import { exampleStudy } from '../domain/example';
import { positionAt } from '../domain/study';
import { emptyTree } from '../domain/positionTree';
import { displayedPly, displayedStudy, emptyLayers, forkLayer, restoreLayer, selectLayer } from './layers';
import {
  activeNode,
  capturePosition,
  childPosition,
  emptyAnalysis,
  newEvaluation,
  receiveCandidate,
  visitPosition,
} from './positionTree';

export const compare = createAction('decision/compare');
export const saveTakeaway = createAction('decision/save');
export const openSavedDecision = createAction('decision/openSaved');
export const retryReading = createAction('reading/retry');
export const boot = createAction('app/started');
export const importStudy = createAction('review/import');
export const reviewExample = createAction('review/example');
export const newGame = createAction('review/new');
export const movePiece = createAction('review/move');
export const explore = createAction('review/explore');
export const studyArchive = createAction('archive/study');
export const evaluate = createAction('evaluation/retry');
export const analyze = createAction('variations/request');
export const copy = createAction('notation/copy');
export const loadMonths = createAction('archive/monthsRequested');
export const loadGames = createAction('archive/gamesRequested');

const SAMPLE_PGN = `[Event "Example game"]
[White "Player One"]
[Black "Player Two"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7`;

const clock = (speed, playing = false) => ({ ply: 0, speed, playing });
export const currentFen = (state) => positionAt(state.review.study, state.review.clock.ply);
export function currentNotation(state) {
  const study = displayedStudy(state);
  return state.review.format === 'fen' ? positionAt(study, displayedPly(state)) : study.pgn;
}
export const PAGE_SIZE = 12;
export const visibleGames = ({ games, page }) => games.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
export const isMainMove = (action) => actions.seek.match(action) || actions.tick.match(action);

function changePly(state, value, pause) {
  const { review } = state;
  review.clock.ply = Math.max(0, Math.min(value, review.study.history.length));
  if (pause) review.clock.playing = false;
  review.promotion = null;
  review.copyStatus = '';
}

const slice = createSlice({
  name: 'study',
  initialState: {
    view: 'study',
    tab: 'review',
    showPath: true,
    reading: {},
    decision: null,
    savedDecisions: [],
    libraryError: false,
    review: {
      revision: 0,
      draft: SAMPLE_PGN,
      study: exampleStudy,
      clock: { ...clock(1), ply: 3 },
      format: 'pgn',
      orientation: 'white',
      promotion: null,
      importError: '',
      copyStatus: '',
      evaluation: newEvaluation(),
    },
    tree: emptyTree(),
    layers: emptyLayers(),
    options: { depth: 20, previewCount: 3 },
    archive: {
      months: [],
      month: '',
      games: [],
      page: 0,
      avatars: {},
      loadingMonths: true,
      loadingGames: false,
      error: '',
    },
  },
  reducers: {
    readingChanged(state, { payload }) {
      state.reading = payload;
    },
    decisionOpened(state, { payload }) {
      state.decision = payload;
      state.review.clock.playing = false;
      state.review.promotion = null;
    },
    decisionClosed(state) {
      state.decision = null;
    },
    decisionSide(state, { payload }) {
      const d = state.decision;
      d.side = payload;
      d.step = Math.min(d.step, d.lines[payload].study.history.length);
      state.review.copyStatus = '';
    },
    decisionStep(state, { payload }) {
      const d = state.decision;
      d.step = Math.max(0, Math.min(payload, d.lines[d.side].study.history.length));
      state.review.copyStatus = '';
    },
    decisionNote(state, { payload }) {
      state.decision.record.note = payload;
      state.decision.message = '';
    },
    decisionMessage(state, { payload }) {
      state.decision.message = payload;
    },
    savedList(state, { payload }) {
      state.savedDecisions = payload;
      state.libraryError = false;
    },
    libraryFailed(state) {
      state.libraryError = true;
    },
    opened(state, { payload: { study, ply, resetOptions } }) {
      Object.assign(state.review, {
        study,
        revision: state.review.revision + 1,
        clock: { ...clock(1), ply },
        format: study.type,
        promotion: null,
        importError: '',
        copyStatus: '',
        evaluation: newEvaluation(),
      });
      state.tree = emptyTree();
      state.layers = emptyLayers();
      state.decision = null;
      state.tab = 'review';
      if (resetOptions) state.options = { depth: 20, previewCount: 3 };
    },
    view(state, { payload }) {
      state.view = payload;
      state.review.clock.playing = false;
      state.review.promotion = null;
    },
    tab(state, { payload }) {
      state.tab = payload;
      state.review.clock.playing = false;
    },
    pathToggled(state) {
      state.showPath = !state.showPath;
    },
    resumed(state, { payload }) {
      restoreLayer(state, payload);
      state.layers = payload.layers ?? emptyLayers();
    },
    layerForked: forkLayer,
    layerSelected: selectLayer,
    positionReset(state) {
      if (state.decision) {
        state.decision.step = 0;
      } else {
        visitPosition(state, 0);
        changePly(state, 0, true);
      }
      state.review.copyStatus = '';
    },
    sessionError(state) {
      state.tree.storageError = 'Could not autosave this study on this device.';
    },
    savedPosition(state) {
      capturePosition(state);
      state.review.clock.playing = false;
    },
    traversal(state, { payload }) {
      state.tree.order = payload;
    },
    visited(state, { payload }) {
      visitPosition(state, payload);
    },
    returned(state) {
      visitPosition(state, activeNode(state)?.parent);
    },
    branchOpened(state, { payload: { study, base, label } }) {
      const parent = capturePosition(state);
      const child = childPosition(state, parent.id, study, base + 1, label);
      visitPosition(state, child.id);
    },
    movePlayed(state, { payload: { move, pgn, headers } }) {
      const { study, clock, evaluation, format } = state.review;
      const ply = clock.ply;
      if (state.tree.active !== null || ply < study.history.length) {
        const parent = capturePosition(state);
        const branch = {
          start: study.start,
          history: [...study.history.slice(0, ply), move],
          pgn,
          headers,
          type: 'pgn',
        };
        const child = childPosition(state, parent.id, branch, ply + 1, 'Your move');
        child.format = format;
        visitPosition(state, child.id);
        state.tab = 'review';
      } else {
        study.history.push(move);
        Object.assign(study, { pgn, headers, type: 'pgn' });
        Object.assign(evaluation, { pending: true, error: '' });
        changePly(state, ply + 1, true);
      }
      state.review.importError = '';
    },
    editDraft(state, { payload }) {
      state.review.draft = payload;
      state.review.importError = '';
    },
    importFailed(state, { payload }) {
      state.review.importError = payload;
    },
    promotion(state, { payload }) {
      state.review.promotion = payload;
      state.review.clock.playing = false;
    },
    option(state, { payload: { name, value } }) {
      state.options[name] = value;
    },
    seek(state, { payload: { ply } }) {
      changePly(state, ply, true);
    },
    tick(state) {
      const { clock, study } = state.review;
      if (!clock.playing) return;
      changePly(state, clock.ply + 1, false);
      if (clock.ply >= study.history.length) clock.playing = false;
    },
    toggle(state) {
      const { clock, study } = state.review;
      if (!study.history.length) return;
      if (!clock.playing && clock.ply >= study.history.length) changePly(state, 0, false);
      clock.playing = !clock.playing;
      state.review.promotion = null;
    },
    speed(state, { payload: { value } }) {
      state.review.clock.speed = value;
    },
    flip(state) {
      state.review.orientation = state.review.orientation === 'white' ? 'black' : 'white';
    },
    format(state, { payload }) {
      state.review.format = payload;
      state.review.copyStatus = '';
    },
    copyStatus(state, { payload }) {
      state.review.copyStatus = payload;
    },
    evalStarted(state) {
      Object.assign(state.review.evaluation, { pending: true, error: '' });
    },
    startScore(state, { payload }) {
      state.review.evaluation.start = payload;
    },
    plyReceived(state, { payload }) {
      state.review.evaluation.scores[payload.index] = payload.score;
      state.review.evaluation.stories[payload.index] = payload.story || null;
    },
    evalFinished(state, { payload = '' }) {
      Object.assign(state.review.evaluation, { pending: false, error: payload });
    },
    linesStarted(state) {
      const node = capturePosition(state);
      state.review.clock.playing = false;
      node.analysis = { ...emptyAnalysis, pending: true, options: { ...state.options } };
    },
    candidatesReceived(state, { payload }) {
      for (const candidate of payload) receiveCandidate(state, candidate);
    },
    linesFinished(state, { payload: { parentId, error = '' } }) {
      Object.assign(state.tree.nodes[parentId].analysis, { pending: false, finished: !error, error });
    },
    monthsStarted(state) {
      state.archive.loadingMonths = true;
      state.archive.error = '';
    },
    monthsReady(state, { payload }) {
      state.archive.months = payload;
      state.archive.loadingMonths = false;
    },
    month(state, { payload }) {
      Object.assign(state.archive, {
        month: payload,
        error: '',
        games: [],
        page: 0,
        loadingGames: false,
      });
    },
    gamesStarted(state) {
      state.archive.loadingGames = true;
      state.archive.error = '';
    },
    gamesReady(state, { payload }) {
      Object.assign(state.archive, { games: payload, loadingGames: false, page: 0 });
    },
    page(state, { payload }) {
      state.archive.page = payload;
    },
    avatar(state, { payload: { name, url } }) {
      state.archive.avatars[name] = url;
    },
    archiveError(state, { payload }) {
      Object.assign(state.archive, { error: payload, loadingGames: false, loadingMonths: false });
    },
  },
});
export const actions = slice.actions;
export default slice.reducer;
