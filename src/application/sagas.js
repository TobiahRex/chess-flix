import { all, call, delay, fork, put, race, select, take, takeEvery, takeLatest } from 'redux-saga/effects';
import { Chess } from 'chess.js';
import { branchAt, gameFromStudy, parseStudy, snapshot, variationStudy } from '../domain/study';
import { actions as a, analyze, boot, copy, currentFen, currentNotation, evaluate, importStudy,
  isMainMove, loadGames, loadMonths, movePiece, newGame, reviewExample, reviewClock, studyArchive, studyCandidate, studyLine, visibleGames } from './state';

function* playback(id) {
  const changed = (action) => a.opened.match(action) || a.movePlayed.match(action) ||
    (id !== 'review' && (isMainMove(action) || a.linesStarted.match(action))) ||
    (id === 'review' && (a.promotion.match(action) || a.compare.match(action))) ||
    (a.toggle.match(action) && action.payload === id) ||
    ((a.speed.match(action) || a.seek.match(action)) && action.payload.id === id);
  while (true) {
    const clock = yield select((s) => reviewClock(s, id));
    if (!clock?.playing) {
      yield take((action) => changed(action) || (id !== 'review' && a.lineReceived.match(action)));
      continue;
    }
    const { elapsed } = yield race({ elapsed: delay(clock.speed * 1000), changed: take(changed) });
    if (elapsed) yield put(a.tick({ id }));
  }
}

export function createStudySaga(ports) {
  function* open(action) {
    try {
      let game, type, ply;
      if (newGame.match(action)) { game = new Chess(); type = 'fen'; ply = 0; }
      else if (reviewExample.match(action)) {
        const example = '[Event "A two-move checkmate"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
        ({ game, type } = parseStudy(example));
        ply = 3;
        yield put(a.editDraft(example));
      } else if (studyCandidate.match(action)) {
        const candidate = yield select((s) => s.lines.suggestions[action.payload]);
        if (!candidate) return;
        game = gameFromStudy(candidate); type = 'fen'; ply = 1;
      } else if (studyLine.match(action)) {
        const line = yield select((s) => s.lines.games[action.payload]);
        ply = line.clock.ply;
        game = new Chess(line.study.start);
        line.study.history.slice(0, ply).forEach((m) => game.move(m.lan));
        type = 'fen';
      } else {
        ({ game, type } = parseStudy(action.payload));
        ply = game.history().length ? 1 : 0;
      }
      yield put(a.opened({ study: snapshot(game, type), ply, resetOptions: importStudy.match(action) }));
      if (studyArchive.match(action) || studyLine.match(action) || studyCandidate.match(action)) yield call(ports.scrollToReview);
    } catch (error) {
      yield put(studyArchive.match(action) ? a.archiveError(error.message) : a.importFailed(error.message));
    }
  }

  function* drop({ payload }) {
    const review = yield select((s) => s.review);
    const game = branchAt(review.study, review.clock.ply);
    let move;
    try { move = game.move(payload); } catch { return; }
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
    } finally { controller.abort(); }
  }

  function* evaluations() {
    yield put(a.evalStarted());
    const { study: { start: fen, history }, evaluation } = yield select((s) => s.review);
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
    } catch (error) { yield put(a.evalFinished(error.message)); }
  }

  function* variations(action) {
    if (!analyze.match(action)) return;
    yield put(a.linesStarted());
    const fen = yield select(currentFen);
    const options = yield select((s) => s.options);
    try {
      yield* stream('/eval/previews', { fen, ...options, progressive: true }, function* ({ type, data }) {
        if (type === 'candidates') {
          yield put(a.candidates(data.moves.map((move) => variationStudy({ startingPosition: data.startingPosition, moves: [move] }))));
        }
        if (type === 'line') yield put(a.lineReceived({ study: variationStudy(data), scores: data.scores }));
      });
      yield put(a.linesFinished());
    } catch (error) { yield put(a.linesFinished(error.message)); }
  }

  function* copyNotation(action) {
    if (!copy.match(action)) return;
    const value = yield select(currentNotation);
    try { yield call(ports.copyText, value); yield put(a.copyStatus('Copied')); }
    catch { yield put(a.copyStatus('Select the notation to copy it manually.')); }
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
    } catch { yield put(a.archiveError('Chess.com archives could not be loaded.')); }
    finally { controller.abort(); }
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
    } catch { yield put(a.archiveError('Could not load games from this month. Please try again.')); }
    finally { controller.abort(); }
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
        } catch { /* The player name and rating remain available when a portrait fails. */ }
      }
    } finally { controller.abort(); }
  }

  return function* root() {
    yield all([
      takeEvery([importStudy.type, newGame.type, reviewExample.type, studyArchive.type, studyLine.type, studyCandidate.type], open),
      takeEvery(movePiece.type, drop),
      takeLatest([boot.type, evaluate.type, a.opened.type, a.movePlayed.type], evaluations),
      takeLatest((action) => analyze.match(action) || a.opened.match(action) || a.movePlayed.match(action) || isMainMove(action), variations),
      takeLatest((action) => copy.match(action) || a.format.match(action) || a.opened.match(action) || a.movePlayed.match(action) || isMainMove(action), copyNotation),
      takeLatest([boot.type, loadMonths.type], months), takeLatest([loadGames.type, a.month.type], games),
      takeLatest([a.gamesReady.type, a.page.type, a.month.type], portraits),
      ...['review', 0, 1, 2, 3, 4, 5].map((id) => fork(playback, id)),
    ]);
  };
}
