import { call, put, select, takeEvery } from 'redux-saga/effects';
import { actions, compare, openSavedDecision, saveTakeaway } from './state';
import { activeNode } from './positionTree';
import { makeDecision, openDecision } from '../domain/decision';
import { exampleAlternative, isExampleMoment } from '../domain/example';
import { gameTitle } from '../domain/study';

export function* decisions(ports) {
  function* loadSaved() {
    try {
      yield put(actions.savedList(yield call(ports.readDecisions)));
    } catch {
      yield put(actions.libraryFailed());
    }
  }
  function* open(action) {
    const state = yield select();
    let record;
    if (openSavedDecision.match(action)) {
      record = action.payload;
    } else {
      const {
        study,
        clock: { ply },
        evaluation,
      } = state.review;
      const active = activeNode(state);
      let sourceStudy = study;
      let base = ply - 1;
      let moves;
      let explanation = '';
      if (action.payload?.ids) {
        const { ids } = action.payload;
        const parent = state.tree.nodes[action.payload.parentId ?? active?.id];
        if (!parent) return;
        const entries = parent.analysis.entries;
        if (
          ids.length !== 2 ||
          ids[0] === ids[1] ||
          !ids.every((id) => entries.some((e) => e.id === id))
        )
          return;
        base = parent.ply;
        sourceStudy = parent.study;
        moves = ids.map((id) => state.tree.nodes[id].study.history.slice(base).map((m) => m.lan));
      } else if (base >= 0) {
        const isExample = isExampleMoment(study, ply);
        const alternative = isExample ? exampleAlternative : evaluation.stories[base]?.preferred;
        if (!alternative?.length || alternative[0] === study.history[base].lan) return;
        moves = [
          study.history.slice(base, base + Math.max(3, alternative.length)).map((m) => m.lan),
          alternative,
        ];
        if (isExample)
          explanation =
            'When the pawn goes two squares, Black’s queen can give checkmate. When the pawn stops one square earlier, it can take the queen if Black tries the same attack.';
      }
      if (!moves) return;
      record = makeDecision(
        sourceStudy,
        base,
        moves,
        gameTitle(state.tree.nodes[0]?.study || study),
        explanation,
      );
      const existing = state.savedDecisions.find((item) => item.id === record.id);
      if (existing) record.note = existing.note;
    }
    try {
      yield put(actions.decisionOpened(openDecision(record)));
      yield call(ports.goToStudy);
    } catch {
      yield put(actions.libraryFailed());
    }
  }
  function* save() {
    const decision = yield select((s) => s.decision);
    if (!decision) return;
    try {
      yield call(ports.saveDecision, decision.record);
      yield put(actions.decisionMessage('Saved on this device.'));
      yield* loadSaved();
    } catch {
      yield put(actions.decisionMessage('Could not save this decision on this device.'));
    }
  }

  yield takeEvery([compare.type, openSavedDecision.type], open);
  yield takeEvery(saveTakeaway.type, save);
  yield takeEvery('app/started', loadSaved);
  yield takeEvery((a) => actions.view.match(a) && a.payload === 'decisions', loadSaved);
}
