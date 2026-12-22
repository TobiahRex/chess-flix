import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions, analyze, studyCandidate } from './application/state';
import GameSubmission from './components/GameSubmission';
import GameData from './components/GameData';
import CurrentGame from './components/CurrentGame';
import PreviewGames from './components/PreviewGames';
import ChessData from './components/ChessData';
import AnalysisControls from './components/AnalysisControls';
import './App.css';

const App = () => {
  const dispatch = useDispatch();
  const { games, suggestions, pending, error, finished } = useSelector((state) => state.lines);
  const { depth, previewCount } = useSelector((state) => state.options);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Chess Flix home">
          <span className="brand-mark" aria-hidden="true">♞</span>
          <span className="brand-name">chess<span>flix</span></span>
        </a>
        <div className="topbar-divider" />
        <span className="topbar-label">GAME STUDY</span>
        <a className="topbar-link" href="#archive">Chess.com archive <span aria-hidden="true">↗</span></a>
      </header>

      <main id="top" className="app-main">
        <section className="page-intro" aria-labelledby="page-title">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CHESS, UNDER THE MICROSCOPE</div>
          <h1 id="page-title">Find the moment<br className="desktop-break" /> that changed the game.</h1>
          <p>Read what each move changed, replay the turning point, and compare it with Stockfish’s line.</p>
        </section>

        <div className="study-layout">
          <section className="review-column" aria-label="Game review">
            <CurrentGame />
            <GameData />
          </section>

          <aside className="study-sidebar" aria-label="Study tools">
            <GameSubmission />
            <AnalysisControls
              fetching={pending}
              error={error}
              depth={depth}
              setDepth={(value) => dispatch(actions.option({ name: 'depth', value }))}
              previewCount={previewCount}
              setPreviewCount={(value) => dispatch(actions.option({ name: 'previewCount', value }))}
              handleGetPreviews={() => dispatch(analyze())}
            />
            {suggestions.length > 0 && <div className="panel candidate-picks" aria-label="Candidate moves">
              <strong>Candidate moves</strong>
              <div>{suggestions.map((candidate, rank) => <button key={candidate.history[0].lan} className="quiet-button"
                onClick={() => dispatch(studyCandidate(rank))}>Study {candidate.history[0].san}</button>)}</div>
              {pending && <small>Calculating continuations…</small>}
            </div>}
            <a className="archive-prompt" href="#archive">
              <span className="archive-prompt-icon" aria-hidden="true">↗</span>
              <span><strong>Looking for a game?</strong><small>Browse your Chess.com archive</small></span>
              <span className="archive-prompt-arrow" aria-hidden="true">→</span>
            </a>
          </aside>
        </div>

        <section className="section-block variations-section" id="variations" aria-labelledby="variations-title">
          <div className="section-heading">
            <div>
              <div className="section-kicker">WHAT COULD HAPPEN NEXT</div>
              <h2 id="variations-title">Explore the variations</h2>
              <p>Compare engine lines from the position you’re studying.</p>
            </div>
            {games.length > 0 && <span className="count-pill">{games.length} lines</span>}
          </div>
          {games.length > 0 ? (
            <PreviewGames
              games={games}
            />
          ) : (
            <div className="empty-state">
              <span className="empty-state-icon" aria-hidden="true">♜</span>
              <div role="status">{pending ? <strong>Calculating candidate lines…</strong> :
                error ? <strong>Candidate analysis was interrupted.</strong> :
                  finished ? <strong>This position has ended. There are no candidate lines.</strong> :
                    <span>Choose a position, then run an analysis to see candidate lines here.</span>}</div>
              {!pending && !finished && <a href="#analysis-title">{error ? 'Retry from analysis controls' : 'Set up analysis'} <span aria-hidden="true">→</span></a>}
            </div>
          )}
        </section>

        <section className="section-block archive-section" id="archive" aria-labelledby="archive-title">
          <ChessData />
        </section>
      </main>

      <footer className="app-footer">
        <span className="footer-brand">chess<span>flix</span></span>
        <span>Take your time. See the whole game.</span>
      </footer>
    </div>
  );
};

export default App;
