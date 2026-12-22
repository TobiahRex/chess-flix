import { createAction, createSlice } from '@reduxjs/toolkit';
import { Chess } from 'chess.js';
import { positionAt, snapshot } from '../domain/study';

export const boot = createAction('app/started');
export const importStudy = createAction('review/import');
export const reviewExample = createAction('review/example');
export const newGame = createAction('review/new');
export const movePiece = createAction('review/move');
export const studyCandidate = createAction('variations/studyCandidate');
export const studyLine = createAction('variations/study');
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
const emptyLines = { games: [], suggestions: [], pending: false, finished: false, error: '' };
const emptyEvaluation = () => ({ scores: [], stories: [], start: null, pending: true, error: '' });
export const reviewClock = (state, id) => id === 'review' ? state.review.clock : state.lines.games[id]?.clock;
export const currentFen = (state) => positionAt(state.review.study, state.review.clock.ply);
export const currentNotation = (state) => state.review.format === 'fen' ? currentFen(state) : state.review.study.pgn;
export const PAGE_SIZE = 12;
export const visibleGames = ({ games, page }) => games.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
export const isMainMove = (action) => (actions.seek.match(action) || actions.tick.match(action)) && action.payload.id === 'review';

function changePly(state, id, value, pause) {
  const playback = reviewClock(state, id);
  if (!playback) return;
  const length = (id === 'review' ? state.review.study : state.lines.games[id].study).history.length;
  playback.ply = Math.max(0, Math.min(value, length));
  if (pause) playback.playing = false;
  if (id === 'review') {
    state.lines = emptyLines;
    state.review.promotion = null;
    state.review.copyStatus = '';
    state.review.comparison = null;
  }
}

const slice = createSlice({
  name: 'study',
  initialState: {
    review: { revision: 0, comparison: null, draft: SAMPLE_PGN, study: snapshot(new Chess(), 'fen'), clock: clock(1), format: 'fen', orientation: 'white', promotion: null,
      importError: '', copyStatus: '', evaluation: emptyEvaluation() },
    lines: emptyLines, options: { depth: 20, previewCount: 3 },
    archive: { months: [], month: '', games: [], page: 0, avatars: {}, loadingMonths: true, loadingGames: false, error: '' },
  },
  reducers: {
    opened(state, { payload: { study, ply, resetOptions } }) {
      Object.assign(state.review, { study, comparison: null, revision: state.review.revision + 1, clock: { ...clock(1), ply }, format: study.type, promotion: null,
        importError: '', copyStatus: '', evaluation: emptyEvaluation() });
      state.lines = emptyLines;
      if (resetOptions) state.options = { depth: 20, previewCount: 3 };
    },
    movePlayed(state, { payload: { move, pgn, headers } }) {
      const { study, clock: playback, evaluation } = state.review;
      const prefix = playback.ply;
      study.history.splice(prefix, study.history.length - prefix, move);
      Object.assign(study, { pgn, headers, type: 'pgn' });
      evaluation.scores.splice(prefix);
      evaluation.stories.splice(prefix);
      Object.assign(evaluation, { pending: true, error: '' });
      state.review.importError = '';
      changePly(state, 'review', prefix + 1, true);
    },
    editDraft(state, { payload }) { state.review.draft = payload; state.review.importError = ''; },
    importFailed(state, { payload }) { state.review.importError = payload; },
    promotion(state, { payload }) { state.review.promotion = payload; state.review.clock.playing = false; },
    option(state, { payload: { name, value } }) { state.options[name] = value; },
    seek(state, { payload: { id, ply } }) { changePly(state, id, ply, true); },
    tick(state, { payload: { id } }) {
      const playback = reviewClock(state, id);
      if (!playback?.playing) return;
      const length = (id === 'review' ? state.review.study : state.lines.games[id].study).history.length;
      changePly(state, id, playback.ply >= length ? 1 : playback.ply + 1, false);
    },
    toggle(state, { payload: id }) {
      const playback = reviewClock(state, id);
      if (playback) playback.playing = !playback.playing;
      if (id === 'review') state.review.promotion = null;
    },
    speed(state, { payload: { id, value } }) { reviewClock(state, id).speed = value; },
    flip(state, { payload: id }) {
      if (id === 'review') state.review.orientation = state.review.orientation === 'white' ? 'black' : 'white';
      else state.lines.games[id].flipped = !state.lines.games[id].flipped;
    },
    format(state, { payload }) { state.review.format = payload; state.review.copyStatus = ''; },
    copyStatus(state, { payload }) { state.review.copyStatus = payload; },
    evalStarted(state) { Object.assign(state.review.evaluation, { pending: true, error: '' }); },
    startScore(state, { payload }) { state.review.evaluation.start = payload; },
    plyReceived(state, { payload }) {
      state.review.evaluation.scores[payload.index] = payload.score;
      state.review.evaluation.stories[payload.index] = payload.story || null;
    },
    compare(state, { payload }) {
      state.review.comparison = payload ? { mode: payload, step: 0 } : null;
      state.review.clock.playing = false;
    },
    compareStep(state, { payload }) { if (state.review.comparison) state.review.comparison.step = payload; },
    candidates(state, { payload }) { state.lines.suggestions = payload; },
    evalFinished(state, { payload = '' }) { Object.assign(state.review.evaluation, { pending: false, error: payload }); },
    linesStarted(state) { state.lines = { ...emptyLines, pending: true }; },
    lineReceived(state, { payload }) { state.lines.games.push({ ...payload, clock: clock(2, true), flipped: false }); },
    linesFinished(state, { payload = '' }) { Object.assign(state.lines, { pending: false, finished: !payload, error: payload }); },
    monthsStarted(state) { state.archive.loadingMonths = true; state.archive.error = ''; },
    monthsReady(state, { payload }) { state.archive.months = payload; state.archive.loadingMonths = false; },
    month(state, { payload }) { Object.assign(state.archive, { month: payload, error: '', games: [], page: 0, loadingGames: false }); },
    gamesStarted(state) { state.archive.loadingGames = true; state.archive.error = ''; },
    gamesReady(state, { payload }) { Object.assign(state.archive, { games: payload, loadingGames: false, page: 0 }); },
    page(state, { payload }) { state.archive.page = payload; },
    avatar(state, { payload: { name, url } }) { state.archive.avatars[name] = url; },
    archiveError(state, { payload }) { Object.assign(state.archive, { error: payload, loadingGames: false, loadingMonths: false }); },
  },
});
export const actions = slice.actions;
export default slice.reducer;
