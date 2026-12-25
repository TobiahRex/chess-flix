import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import App from './App';
import reducer, { boot } from './application/state';
import { createStudySaga } from './application/sagas';
import { openStream, request } from './infrastructure/api';
import { getGames, getArchives } from './infrastructure/archive';
import { readView, listenView, goToStudy } from './infrastructure/navigation';
import { readStudySession, writeStudySession, listenForPageExit } from './infrastructure/studySession';
import { readDecisions, saveDecision } from './infrastructure/decisions';

const saga = createSagaMiddleware();
const store = configureStore({ reducer, middleware: (defaults) => defaults({ thunk: false }).concat(saga) });
saga.run(createStudySaga({
  openStream, getGames, getArchives, readDecisions, saveDecision,
  readPosition: (body, signal) => request('/position-reading', { body, signal }),
  avatar: async (name, signal) => (await request(`/archive/players/${encodeURIComponent(name)}`, { signal })).avatar,
  copyText: (value) => navigator.clipboard.writeText(value),
  readView, listenView, goToStudy, readStudySession, writeStudySession, listenForPageExit,
}));
store.dispatch(boot());
ReactDOM.createRoot(document.getElementById('root')).render(<Provider store={store}><App /></Provider>);
