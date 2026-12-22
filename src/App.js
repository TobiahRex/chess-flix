import React, { useState } from 'react';
import { Chess, validateFen } from 'chess.js';
import GameSubmission from './components/GameSubmission';
import GameData from './components/GameData';
import CurrentGame from './components/CurrentGame';
import PreviewGames from './components/PreviewGames';
import ChessData from './components/ChessData';
import AnalysisControls from './components/AnalysisControls';
import { gameReset, getPreviews } from './services';
import './App.css';

const App = () => {
  const [games, setGamePreviews] = useState([]);
  const [previewCount, setPreviewCount] = useState(3);
  const [depth, setDepth] = useState(20);
  const [gameData, setGameData] = useState({ type: '', game: null, move: 0 });
  const [fetching, setFetching] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [importError, setImportError] = useState('');
  const [orientation, setOrientation] = useState('white');
  const [targetPosition, setTargetPosition] = useState(new Chess().fen());

  const handleGameSubmission = async (text) => {
    setImportError('');
    setAnalysisError('');
    const source = text.trim();

    if (!source) {
      setImportError('Paste a PGN or FEN to start reviewing a game.');
      return;
    }

    try {
      const chess = new Chess();
      const isFen = validateFen(source).ok;
      if (isFen) {
        chess.load(source);
      } else {
        chess.loadPgn(source);
        if (!chess.history().length) {
          throw new Error('That PGN does not contain any moves.');
        }
      }

      await gameReset();
      setGameData({ type: isFen ? 'fen' : 'pgn', game: chess, move: 0 });
      setTargetPosition(chess.fen());
      setFetching(false);
      setPreviewCount(3);
      setDepth(20);
      setGamePreviews([]);
    } catch (error) {
      setImportError(error.message || 'Could not read that game. Check the PGN or FEN and try again.');
    }
  };

  const handleGetPreviews = async () => {
    if (previewCount <= 0 || fetching) {
      setGamePreviews([]);
      return;
    }

    setFetching(true);
    setAnalysisError('');
    try {
      const data = await getPreviews({
        fen: targetPosition,
        previewCount: Number(previewCount),
        depth: Number(depth),
      });
      setGamePreviews(data?.previews || []);
    } catch (error) {
      console.error('Could not analyze this position:', error);
      setAnalysisError('The engine could not analyze this position. Please try again.');
      setGamePreviews([]);
    } finally {
      setFetching(false);
    }
  };

  const handleSetCurrentGame = (game, type) => {
    setGameData({ type, game, move: 0 });
    setTargetPosition(game.fen());
    setGamePreviews([]);
    setAnalysisError('');
  };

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
          <p>Replay every move, spot the turning points, and explore what could have happened next.</p>
        </section>

        <div className="study-layout">
          <section className="review-column" aria-label="Game review">
            <CurrentGame
              orientation={orientation}
              gameData={gameData}
              setTargetPosition={setTargetPosition}
              setCurrentGame={handleSetCurrentGame}
              setOrientation={setOrientation}
            />
            <GameData gameData={gameData} />
          </section>

          <aside className="study-sidebar" aria-label="Study tools">
            <GameSubmission
              handleGameSubmission={handleGameSubmission}
              error={importError}
            />
            <AnalysisControls
              fetching={fetching}
              error={analysisError}
              depth={depth}
              setDepth={setDepth}
              previewCount={previewCount}
              setPreviewCount={setPreviewCount}
              handleGetPreviews={handleGetPreviews}
            />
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
              orientation={orientation}
              setCurrentGame={handleSetCurrentGame}
            />
          ) : (
            <div className="empty-state">
              <span className="empty-state-icon" aria-hidden="true">♜</span>
              <div><strong>Your next move is waiting.</strong><span>Choose a position, then run an analysis to see candidate lines here.</span></div>
              <a href="#study-tools">Set up analysis <span aria-hidden="true">→</span></a>
            </div>
          )}
        </section>

        <section className="section-block archive-section" id="archive" aria-labelledby="archive-title">
          <ChessData setCurrentGame={handleSetCurrentGame} />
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
