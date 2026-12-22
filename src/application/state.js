import { createAction, createSlice, current } from '@reduxjs/toolkit';
import { exampleStudy } from '../domain/example';
import { positionAt } from '../domain/study';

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
const emptyLines = { games: [], suggestions: [], pending: false, finished: false, error: '' };
const emptyEvaluation = () => ({ scores: [], stories: [], start: null, pending: true, error: '' });
export const currentFen = (state) => positionAt(state.review.study, state.review.clock.ply);
export const currentNotation = (state) =>
  state.review.format === 'fen' ? currentFen(state) : state.review.study.pgn;
export const PAGE_SIZE = 12;
export const visibleGames = ({ games, page }) => games.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
export const isMainMove = (action) => actions.seek.match(action) || actions.tick.match(action);

function changePly(state, value, pause) {
  const { review } = state;
  review.clock.ply = Math.max(0, Math.min(value, review.study.history.length));
  if (pause) review.clock.playing = false;
  review.promotion = null;
  review.copyStatus = '';
  state.lines = emptyLines;
}

// The return point belongs to the played game, even when exploring a line within another line.
function rememberGame(state) {
  const r = current(state.review);
  if (!r.origin)
    state.review.origin = {
      study: r.study,
      ply: r.clock.ply,
      evaluation: r.evaluation,
      format: r.format,
      lines: state.lines,
      tab: state.tab,
    };
}

const slice = createSlice({
  name: 'study',
  initialState: {
    view: 'study',
    tab: 'review',
    showPath: true,
    review: {
      revision: 0,
      origin: null,
      branchLabel: '',
      draft: SAMPLE_PGN,
      study: exampleStudy,
      clock: { ...clock(1), ply: 3 },
      format: 'pgn',
      orientation: 'white',
      promotion: null,
      importError: '',
      copyStatus: '',
      evaluation: emptyEvaluation(),
    },
    lines: emptyLines,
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
    opened(state, { payload: { study, ply, resetOptions } }) {
      Object.assign(state.review, {
        study,
        origin: null,
        branchLabel: '',
        revision: state.review.revision + 1,
        clock: { ...clock(1), ply },
        format: study.type,
        promotion: null,
        importError: '',
        copyStatus: '',
        evaluation: emptyEvaluation(),
      });
      state.lines = emptyLines;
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
    branchOpened(state, { payload: { study, base, label } }) {
      rememberGame(state);
      const r = state.review;
      Object.assign(r, {
        study,
        branchLabel: label,
        promotion: null,
        copyStatus: '',
        clock: { ...r.clock, playing: false, ply: base + 1 },
        evaluation: {
          ...emptyEvaluation(),
          start: r.evaluation.start,
          scores: r.evaluation.scores.slice(0, base),
          stories: r.evaluation.stories.slice(0, base),
        },
      });
      state.lines = emptyLines;
      state.tab = 'review';
    },
    returned(state) {
      const r = state.review;
      if (!r.origin) return;
      const { study, ply, evaluation, format, lines, tab } = r.origin;
      Object.assign(r, {
        study,
        evaluation,
        format,
        origin: null,
        branchLabel: '',
        promotion: null,
        copyStatus: '',
        clock: { ...r.clock, ply, playing: false },
      });
      state.lines = lines;
      state.tab = tab;
    },
    movePlayed(state, { payload: { move, pgn, headers } }) {
      const { study, clock: playback, evaluation } = state.review;
      const prefix = playback.ply;
      if (prefix < study.history.length && !state.review.origin) {
        rememberGame(state);
        state.review.branchLabel = 'Your continuation';
      }
      study.history.splice(prefix, study.history.length - prefix, move);
      Object.assign(study, { pgn, headers, type: 'pgn' });
      evaluation.scores.splice(prefix);
      evaluation.stories.splice(prefix);
      Object.assign(evaluation, { pending: true, error: '' });
      state.review.importError = '';
      changePly(state, prefix + 1, true);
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
    candidates(state, { payload }) {
      state.lines.suggestions = payload;
    },
    evalFinished(state, { payload = '' }) {
      Object.assign(state.review.evaluation, { pending: false, error: payload });
    },
    linesStarted(state) {
      state.lines = { ...emptyLines, pending: true };
    },
    lineReceived(state, { payload }) {
      state.lines.games.push(payload);
    },
    linesFinished(state, { payload = '' }) {
      Object.assign(state.lines, { pending: false, finished: !payload, error: payload });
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
