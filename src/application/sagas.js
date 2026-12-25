import { eventChannel } from 'redux-saga';
import {
  all,
  call,
  delay,
  fork,
  put,
  race,
  select,
  take,
  takeEvery,
  takeLatest,
} from 'redux-saga/effects';
import { Chess } from 'chess.js';
import { branchAt, parseStudy, snapshot } from '../domain/study';
import { createPositionReading } from './positionReading';
import { activeNode, currentAnalysis } from './positionTree';
import { decisions } from './decisions';
import { exampleAlternative, examplePgn, isExampleMoment } from '../domain/example';
import {
  actions as a,
  analyze,
  boot,
  copy,
  currentFen,
  currentNotation,
  evaluate,
  importStudy,
  isMainMove,
  loadGames,
  loadMonths,
  movePiece,
  newGame,
  reviewExample,
  retryReading,
  studyArchive,
  explore,
  visibleGames,
} from './state';

const studyChanged = (action) =>
  a.opened.match(action) ||
  a.layerForked.match(action) ||
  a.layerSelected.match(action) ||
  a.positionReset.match(action) ||
  a.branchOpened.match(action) ||
  a.returned.match(action) ||
  a.visited.match(action) ||
  a.movePlayed.match(action);

function* playback() {
  const changed = (action) =>
    studyChanged(action) ||
    a.toggle.match(action) ||
    a.speed.match(action) ||
    a.seek.match(action) ||
    a.view.match(action) ||
    a.promotion.match(action) ||
    a.tab.match(action);
  while (true) {
    const clock = yield select((s) => s.review.clock);
    if (!clock.playing) {
      yield take(changed);
      continue;
    }
    const { elapsed } = yield race({ elapsed: delay(clock.speed * 1000), changed: take(changed) });
    if (elapsed) yield put(a.tick());
  }
}

export function createStudySaga(ports) {
  function* resumeSession() {
    const session = yield call(ports.readStudySession);
    if (session) yield put(a.resumed(session));
    else yield put(evaluate());
  }
  let dirty = false;
  function* flushStudy() {
    if (!dirty) return;
    try {
      yield call(ports.writeStudySession, yield select());
      dirty = false;
    } catch { yield put(a.sessionError()); }
  }
  function* autosave() {
    dirty = true;
    yield delay(250);
    yield* flushStudy();
  }
  function* saveOnExit() {
    const channel = eventChannel(ports.listenForPageExit);
    try {
      while (true) {
        yield take(channel);
        yield* flushStudy();
      }
    } finally { channel.close(); }
  }
  function* navigation() {
    const channel = eventChannel(ports.listenView);
    try {
      yield put(a.view(yield call(ports.readView)));
      while (true) yield put(a.view(yield take(channel)));
    } finally {
      channel.close();
    }
  }

  function* open(action) {
    try {
      let game, type, ply;
      if (newGame.match(action)) {
        game = new Chess();
        type = 'fen';
        ply = 0;
      } else if (reviewExample.match(action)) {
        ({ game, type } = parseStudy(examplePgn));
        ply = 3;
      } else {
        ({ game, type } = parseStudy(action.payload));
        ply = game.history().length ? 1 : 0;
      }
      yield put(a.opened({ study: snapshot(game, type), ply, resetOptions: importStudy.match(action) }));
      yield call(ports.goToStudy);
    } catch (error) {
      yield put(
        studyArchive.match(action) ? a.archiveError(error.message) : a.importFailed(error.message),
      );
    }
  }

  function* openBranch({ payload: { source } }) {
    const review = yield select((s) => s.review);
    const ply = review.clock.ply;
    let base = ply,
      moves,
      label;
    const story = review.evaluation.stories[ply - 1];
    if (source === 'example' && isExampleMoment(review.study, ply)) {
      base = ply - 1;
      moves = exampleAlternative;
      label = 'Illustrative line';
    } else if (source === 'before') {
      base = ply - 1;
      moves = story?.preferred;
      label = 'Engine alternative';
    } else if (source === 'after') {
      moves = story?.reply;
      label = 'Engine reply';
    }
    if (!moves?.length || base < 0) return;
    const game = branchAt(review.study, base);
    for (const move of moves) game.move(move);
    yield put(a.branchOpened({ study: snapshot(game, 'pgn'), base, label }));
  }

  function* drop({ payload }) {
    const review = yield select((s) => s.review);
    const game = branchAt(review.study, review.clock.ply);
    let move;
    try {
      move = game.move(payload);
    } catch {
      return;
    }
    yield put(a.movePlayed({ move, pgn: game.pgn(), headers: { ...game.header() } }));
  }

  function* stream(path, body, receive) {
    const controller = new AbortController();
    try {
      const next = yield call(ports.openStream, path, body, controller.signal);
      while (true) {
        const event = yield call(next);
        if (event.type === 'done') return;
        if (event.type === 'invalid' || event.type === 'error') throw new Error(event.data);
        yield* receive(event);
      }
    } finally {
      controller.abort();
    }
  }

  function* evaluations(action) {
    const {
      study: { start: fen, history },
      evaluation,
    } = yield select((s) => s.review);
    if (!evaluate.match(action) && !evaluation.pending && !evaluation.error) return;
    yield put(a.evalStarted());
    try {
      const kind = history.length ? 'game' : 'position';
      const body = history.length ? { fen, moves: history.map((m) => m.lan) } : { fen };
      if (evaluation.scores.length) body.afterPly = evaluation.scores.length;
      let received = 0;
      yield* stream(`/eval/${kind}`, body, function* ({ type, data }) {
        if (type === 'start') yield put(a.startScore(data));
        if (type === 'position') yield put(a.startScore(data.score));
        if (type === 'ply') {
          received += 1;
          const index = (data.ply ?? received) - 1;
          yield put(a.plyReceived({ index, score: data.score, story: data.story }));
        }
      });
      yield put(a.evalFinished());
    } catch (error) {
      yield put(a.evalFinished(error.message));
    }
  }

  function* variations() {
    // Scrubbing can land on an existing child whose search is still running.
    yield put(a.savedPosition());
    if ((yield select(currentAnalysis)).pending) return;
    yield put(a.linesStarted());
    const parent = yield select(activeNode);
    const parentId = parent.id;
    const options = parent.analysis.options;
    const fen = yield select(currentFen);
    const game = branchAt(parent.study, parent.ply);
    const prefix = parent.study.history.slice(0, parent.ply);
    function candidate(moves, score, complete) {
      const continuation = [];
      try {
        for (const move of moves) continuation.push(game.move(move));
        return {
          parentId,
          score,
          complete,
          study: {
            type: 'pgn',
            start: parent.study.start,
            history: prefix.concat(continuation),
            pgn: game.pgn(),
            headers: { ...game.header() },
          },
        };
      } finally {
        for (let i = 0; i < continuation.length; i++) game.undo();
      }
    }
    try {
      yield* stream(
        '/eval/previews',
        { fen, ...options, progressive: true },
        function* ({ type, data }) {
          if (type === 'candidates')
            yield put(a.candidatesReceived(data.moves.map((move) => candidate([move], null, false))));
          if (type === 'line' && data.moves.length) {
            const previous = yield select((s) => s.review.study);
            yield put(a.candidatesReceived([candidate(data.moves, data.scores[0], true)]));
            if (previous !== (yield select((s) => s.review.study))) yield put(evaluate());
          }
        },
      );
      yield put(a.linesFinished({ parentId }));
    } catch (error) {
      yield put(a.linesFinished({ parentId, error: error.message }));
    }
  }

  // A study owns its searches. Navigating the tree keeps each search attached to its source;
  // replacing the game cancels the entire group and aborts its HTTP streams.
  function* studySearches() {
    while (true) {
      yield take(analyze.type);
      yield fork(variations);
    }
  }

  function* copyNotation(action) {
    if (!copy.match(action)) return;
    const value = yield select(currentNotation);
    try {
      yield call(ports.copyText, value);
      yield put(a.copyStatus('Copied'));
    } catch {
      yield put(a.copyStatus('Select the notation to copy it manually.'));
    }
    yield delay(2000);
    yield put(a.copyStatus(''));
  }

  function* months() {
    const controller = new AbortController();
    yield put(a.monthsStarted());
    try {
      const data = yield call(ports.getArchives, controller.signal);
      yield put(a.monthsReady(data));
      if (!data.length) yield put(a.archiveError('There are no archived months for this player.'));
    } catch {
      yield put(a.archiveError('Chess.com archives could not be loaded.'));
    } finally {
      controller.abort();
    }
  }
  function* games(action) {
    if (!loadGames.match(action)) return;
    const controller = new AbortController();
    yield put(a.gamesStarted());
    try {
      const month = yield select((s) => s.archive.month);
      const data = yield call(ports.getGames, month, controller.signal);
      yield put(a.gamesReady(data));
      if (!data.length) yield put(a.archiveError('No standard chess games found for this month.'));
    } catch {
      yield put(a.archiveError('Could not load games from this month. Please try again.'));
    } finally {
      controller.abort();
    }
  }
  function* portraits() {
    const archive = yield select((s) => s.archive);
    const names = new Set(visibleGames(archive).flatMap((g) => [g.white.username, g.black.username]));
    const controller = new AbortController();
    try {
      for (const name of names) {
        if (Object.prototype.hasOwnProperty.call(archive.avatars, name)) continue;
        try {
          const url = yield call(ports.avatar, name, controller.signal);
          yield put(a.avatar({ name, url: url || '' }));
        } catch {
          /* The player name and rating remain available when a portrait fails. */
        }
      }
    } finally {
      controller.abort();
    }
  }

  return function* root() {
    yield all([
      takeEvery([importStudy.type, newGame.type, reviewExample.type, studyArchive.type], open),
      takeEvery(explore.type, openBranch),
      takeLatest(
        (act) =>
          studyChanged(act) ||
          isMainMove(act) ||
          a.view.match(act) ||
          a.tab.match(act) ||
          a.toggle.match(act) ||
          a.resumed.match(act) ||
          a.savedPosition.match(act) ||
          a.promotion.match(act) ||
          retryReading.match(act),
        createPositionReading(ports.readPosition),
      ),
      takeEvery(movePiece.type, drop),
      takeLatest((act) => a.resumed.match(act) || evaluate.match(act) || studyChanged(act), evaluations),
      takeLatest([boot.type, a.opened.type, a.layerForked.type, a.layerSelected.type], studySearches),
      takeLatest(
        (action) =>
          copy.match(action) || a.format.match(action) || studyChanged(action) || isMainMove(action),
        copyNotation,
      ),
      takeLatest([boot.type, loadMonths.type], months),
      takeLatest([loadGames.type, a.month.type], games),
      takeLatest([a.gamesReady.type, a.page.type, a.month.type], portraits),
      takeEvery(boot.type, resumeSession),
      takeLatest((action) => studyChanged(action) || isMainMove(action) || a.toggle.match(action) ||
        a.tab.match(action) || a.flip.match(action) || a.speed.match(action) || a.format.match(action) ||
        a.savedPosition.match(action) || a.traversal.match(action) || a.option.match(action) ||
        a.pathToggled.match(action) || a.decisionOpened.match(action) || a.decisionClosed.match(action) ||
        a.decisionSide.match(action) || a.decisionStep.match(action) || a.decisionNote.match(action) ||
        a.linesStarted.match(action) || a.candidatesReceived.match(action) || a.linesFinished.match(action), autosave),
      fork(saveOnExit),
      fork(decisions, ports),
      fork(playback),
      fork(navigation),
    ]);
  };
}
