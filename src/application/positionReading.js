import { createSelector } from '@reduxjs/toolkit';
import { call, delay, put, select } from 'redux-saga/effects';
import { actions } from './state';

export const storyEnabled = process.env.REACT_APP_POSITION_STORY === 'true';

export const readingPosition = createSelector(
  [(state) => state.review.study, (state) => state.review.clock.ply],
  (study, ply) => ({ fen: study.start, moves: study.history.slice(0, ply).map((move) => move.lan) }),
);
export const readingKey = createSelector([readingPosition], (position) => JSON.stringify(position));

export function createPositionReading(readPosition) {
  const recent = new Map();
  return function* positionReading() {
    const { view, tab, review } = yield select();
    if (!storyEnabled || view !== 'study' || tab !== 'story' || review.clock.playing) return;
    const body = yield select(readingPosition);
    const key = yield select(readingKey);
    if (recent.has(key)) {
      yield put(actions.readingChanged({ key, text: recent.get(key) }));
      return;
    }
    yield put(actions.readingChanged({ key }));
    // Scrubbing through a line should issue a single request when the cursor settles.
    yield delay(300);
    const controller = new AbortController();
    try {
      const { text } = yield call(readPosition, body, controller.signal);
      if (!text) throw new Error('The vision model returned an empty reading.');
      recent.set(key, text);
      if (recent.size > 64) recent.delete(recent.keys().next().value);
      yield put(actions.readingChanged({ key, text }));
    } catch (error) {
      yield put(actions.readingChanged({ key, error: error.message }));
    } finally {
      controller.abort();
    }
  };
}
