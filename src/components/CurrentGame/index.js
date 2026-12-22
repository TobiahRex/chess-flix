import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import EvalGraph from '../EvalGraph';
import { getGameEvals, getPsxnEval, gameReset } from '../../services';

const formatEvaluation = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  const pawns = (Number(value) / 100).toFixed(2);
  return Number(value) > 0 ? `+${pawns}` : pawns;
};

const CurrentGame = ({
  gameData,
  orientation,
  setTargetPosition,
  setCurrentGame,
  setOrientation,
}) => {
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [boardPosition, setBoardPosition] = useState(gameData.game?.fen() || 'start');
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fetching, setFetching] = useState(false);
  const [evals, setEvals] = useState([]);
  const [singleEval, setSingleEval] = useState(null);
  const [boardWidth, setBoardWidth] = useState(480);
  const boardFrameRef = useRef(null);
  const timerId = useRef(null);
  const history = useMemo(() => gameData.game?.history({ verbose: true }) || [], [gameData.game]);
  const headers = gameData.game?.header() || {};
  const currentEvaluation = singleEval ?? evals[currentMoveIndex] ?? evals[currentMoveIndex - 1] ?? null;
  const isWhiteTurn = new Chess(boardPosition === 'start' ? undefined : boardPosition).turn() === 'w';
  const topPlayer = orientation === 'white' ? 'Black' : 'White';
  const bottomPlayer = orientation === 'white' ? 'White' : 'Black';
  const bottomPlayerToMove = isWhiteTurn === (orientation === 'white');

  const playerName = (color) => {
    const name = headers[color];
    const rating = headers[`${color}Elo`];
    return name ? `${name}${rating ? ` · ${rating}` : ''}` : color;
  };

  const goToMove = useCallback((index) => {
    if (index < 0) {
      const startPosition = history[0]?.before || gameData.game?.fen() || new Chess().fen();
      setCurrentMoveIndex(-1);
      setBoardPosition(startPosition);
      setTargetPosition(startPosition);
      return;
    }
    const move = history[index];
    if (!move) return;
    setCurrentMoveIndex(index);
    setBoardPosition(move.after);
    setTargetPosition(move.after);
  }, [gameData.game, history, setTargetPosition]);

  const handleNextMove = useCallback(() => {
    if (!history.length) return;
    const nextIndex = currentMoveIndex >= history.length - 1 ? 0 : currentMoveIndex + 1;
    goToMove(nextIndex);
  }, [currentMoveIndex, goToMove, history.length]);

  const handlePreviousMove = useCallback(() => {
    if (currentMoveIndex <= 0) {
      goToMove(-1);
      return;
    }
    goToMove(currentMoveIndex - 1);
  }, [currentMoveIndex, goToMove]);

  const handleReset = useCallback(() => goToMove(-1), [goToMove]);

  const handlePositionChange = (from, to) => {
    try {
      const nextGame = new Chess(boardPosition === 'start' ? undefined : boardPosition);
      const move = nextGame.move({ from, to });
      if (!move) return false;

      const nextFen = nextGame.fen();
      setBoardPosition(nextFen);
      setTargetPosition(nextFen);
      setCurrentGame(nextGame, 'fen');
      setSingleEval(null);
      setFetching(true);

      getPsxnEval({ fen: nextFen })
        .then(({ evaluation }) => {
          setSingleEval(evaluation);
          setEvals((previous) => previous.concat(evaluation));
        })
        .finally(() => setFetching(false));
      return true;
    } catch (error) {
      return false;
    }
  };

  const handleNotationClick = (index) => goToMove(index);

  const handleNewGame = async () => {
    await gameReset();
    setCurrentGame(new Chess(), 'fen');
    setCurrentMoveIndex(-1);
    setEvals([]);
    setSingleEval(null);
    setIsPlaying(false);
  };

  useEffect(() => {
    const frame = boardFrameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const availableWidth = Math.floor(entries[0].contentRect.width);
      if (availableWidth > 0) setBoardWidth(Math.min(560, availableWidth));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const loadEvaluations = async (moves) => {
      setFetching(true);
      try {
        const result = await getGameEvals({
          fen: moves[0]?.before || gameData.game?.fen() || new Chess().fen(),
          moves: moves.map((move) => move.lan),
        });
        setEvals(result?.evaluations || []);
      } finally {
        setFetching(false);
      }
    };

    setIsPlaying(false);
    setSingleEval(null);
    setEvals([]);
    if (history.length) loadEvaluations(history);

    const firstMove = history[0];
    const firstPosition = firstMove?.after || gameData.game?.fen() || new Chess().fen();
    setBoardPosition(firstPosition);
    setTargetPosition(firstPosition);
    setCurrentMoveIndex(firstMove ? 0 : -1);

    return () => clearInterval(timerId.current);
    // A new game object means a new review line, even when its final FEN is unchanged.
  }, [gameData.game, history, setTargetPosition]);

  useEffect(() => {
    if (isPlaying && history.length) {
      timerId.current = setInterval(handleNextMove, speed * 1000);
    } else {
      clearInterval(timerId.current);
    }
    return () => clearInterval(timerId.current);
  }, [handleNextMove, history.length, isPlaying, speed]);

  const moveNumber = currentMoveIndex < 0 ? 0 : Math.floor(currentMoveIndex / 2) + 1;

  return (
    <section className="current-game panel" aria-labelledby="review-title">
      <div className="review-card-header">
        <div>
          <div className="section-kicker">THE GAME, MOVE BY MOVE</div>
          <h2 id="review-title">Game review</h2>
        </div>
        <button className="quiet-button" type="button" onClick={handleNewGame}>
          <span aria-hidden="true">＋</span> New game
        </button>
      </div>

      <div className="review-board-layout">
        <div className="board-column">
          <div className={`evaluation-banner ${currentEvaluation > 0 ? 'is-positive' : currentEvaluation < 0 ? 'is-negative' : ''}`}>
            <span className="evaluation-label"><span className="live-dot" /> POSITION EVALUATION</span>
            <strong aria-live="polite">{fetching ? '…' : formatEvaluation(currentEvaluation)}</strong>
            <span className="evaluation-side">{currentEvaluation === null ? 'Waiting for analysis' : 'Pawns · White perspective'}</span>
          </div>

          <div className="board-player player-top">
            <span className="player-piece" aria-hidden="true">♟</span>
            <span>{playerName(topPlayer)}</span>
            <small>{topPlayer}</small>
          </div>

          <div className="board-frame" ref={boardFrameRef}>
            <Chessboard
              position={boardPosition}
              boardWidth={boardWidth}
              showBoardNotation={true}
              boardOrientation={orientation}
              customLightSquareStyle={{ backgroundColor: '#e9ddc7' }}
              customDarkSquareStyle={{ backgroundColor: '#9a7457' }}
              customBoardStyle={{ borderRadius: '8px', overflow: 'hidden' }}
              onPieceDrop={handlePositionChange}
            />
          </div>

          <div className="board-player player-bottom">
            <span className="player-piece" aria-hidden="true">♙</span>
            <span>{playerName(bottomPlayer)}</span>
            <small>{bottomPlayer}</small>
            <span className={`turn-indicator ${bottomPlayerToMove ? 'is-active' : ''}`}>
              {bottomPlayerToMove ? 'TO MOVE' : ''}
            </span>
          </div>

          <div className="board-controls" aria-label="Game playback controls">
            <button type="button" onClick={handleReset} disabled={!history.length || currentMoveIndex < 0} aria-label="Go to start" title="Go to start">|‹</button>
            <button type="button" onClick={handlePreviousMove} disabled={!history.length || currentMoveIndex < 0} aria-label="Previous move" title="Previous move">‹</button>
            <button className="play-button" type="button" onClick={() => setIsPlaying((playing) => !playing)} disabled={!history.length} aria-label={isPlaying ? 'Pause game' : 'Play game'} title={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? 'Ⅱ' : '▶'}
            </button>
            <button type="button" onClick={handleNextMove} disabled={!history.length} aria-label="Next move" title="Next move">›</button>
            <button className="flip-button" type="button" onClick={() => setOrientation((side) => side === 'white' ? 'black' : 'white')} aria-label="Flip board" title="Flip board">⇅ <span>Flip board</span></button>
            <span className="move-position">{history.length ? `${String(moveNumber).padStart(2, '0')} / ${Math.ceil(history.length / 2)}` : '— / —'}</span>
          </div>

          <div className="playback-speed">
            <label htmlFor="speed-current-game">Playback speed</label>
            <input
              id="speed-current-game"
              type="range"
              min="0.5"
              max="5"
              step="0.5"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
            <span>{speed}s / move</span>
          </div>

          <div className="evaluation-chart-card">
            <div className="chart-heading"><span>Evaluation over time</span><small>White advantage ↑</small></div>
            <EvalGraph evals={evals} history={history} />
          </div>
        </div>

        <aside className="move-panel" aria-label="Move list">
          <div className="move-panel-heading">
            <div><span className="section-kicker">FOLLOW THE STORY</span><h3>Moves</h3></div>
            <span className="count-pill">{history.length} ply</span>
          </div>
          {history.length ? (
            <div className="move-list">
              {Array.from({ length: Math.ceil(history.length / 2) }, (_, rowIndex) => {
                const whiteIndex = rowIndex * 2;
                const blackIndex = whiteIndex + 1;
                return (
                  <div className="move-row" key={rowIndex}>
                    <span className="move-number">{rowIndex + 1}.</span>
                    <button
                      type="button"
                      className={currentMoveIndex === whiteIndex ? 'is-current' : ''}
                      aria-current={currentMoveIndex === whiteIndex ? 'step' : undefined}
                      onClick={() => handleNotationClick(whiteIndex)}
                    >
                      {history[whiteIndex].san}
                    </button>
                    {history[blackIndex] ? (
                      <button
                        type="button"
                        className={currentMoveIndex === blackIndex ? 'is-current' : ''}
                        aria-current={currentMoveIndex === blackIndex ? 'step' : undefined}
                        onClick={() => handleNotationClick(blackIndex)}
                      >
                        {history[blackIndex].san}
                      </button>
                    ) : <span className="empty-move">·</span>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="moves-empty"><span aria-hidden="true">♟</span><strong>Every review starts somewhere.</strong><small>Load a PGN to step through the moves, or make a move on the board.</small></div>
          )}
          <div className="turn-note">
            <span className={`turn-dot ${isWhiteTurn ? 'white-turn' : 'black-turn'}`} />
            {isWhiteTurn ? 'White' : 'Black'} to move
          </div>
        </aside>
      </div>
    </section>
  );
};

export default CurrentGame;
