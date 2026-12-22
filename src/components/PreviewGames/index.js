import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { parseCentipawn } from '../../utils';
import EvalGraph from '../EvalGraph';

const PreviewGame = ({ gameData, gameIx, setCurrentGame, boardOrientation }) => {
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [speed, setSpeed] = useState(2);
  const [isPlaying, setIsPlaying] = useState(true);
  const [orientation, setBoardOrientation] = useState(boardOrientation);
  const [boardWidth, setBoardWidth] = useState(290);
  const boardFrameRef = useRef(null);

  const line = useMemo(() => {
    const chess = new Chess(gameData.startingPosition);
    gameData.moves.forEach((move) => chess.move(move));
    return chess.history({ verbose: true });
  }, [gameData]);

  useEffect(() => {
    setCurrentIndex(-1);
    setIsPlaying(true);
  }, [gameData]);

  useEffect(() => {
    setBoardOrientation(boardOrientation);
  }, [boardOrientation]);

  useEffect(() => {
    const frame = boardFrameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const availableWidth = Math.floor(entries[0].contentRect.width);
      if (availableWidth > 0) setBoardWidth(Math.min(320, availableWidth));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isPlaying || !line.length) return undefined;
    const timer = window.setTimeout(() => {
      setCurrentIndex((index) => index >= line.length - 1 ? 0 : index + 1);
    }, speed * 1000);
    return () => window.clearTimeout(timer);
  }, [currentIndex, isPlaying, line.length, speed]);

  const setPositionAt = (index) => {
    setCurrentIndex(Math.max(-1, Math.min(index, line.length - 1)));
    setIsPlaying(false);
  };

  const handleUsePosition = () => {
    const chess = new Chess(gameData.startingPosition);
    line.slice(0, currentIndex + 1).forEach((move) => chess.move(move.lan));
    setCurrentGame(chess, 'fen');
    document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
  };

  const boardPosition = line[currentIndex]?.after || gameData.startingPosition;
  const evaluation = currentIndex >= 0 ? gameData.evaluations[currentIndex] : null;

  return (
    <article className="variation-card">
      <div className="variation-card-heading">
        <div><span className="section-kicker">CANDIDATE LINE</span><h3>Variation {String(gameIx + 1).padStart(2, '0')}</h3></div>
        <span className={`variation-evaluation ${evaluation > 0 ? 'is-positive' : evaluation < 0 ? 'is-negative' : ''}`}>
          {evaluation === null ? '—' : parseCentipawn(evaluation)}
        </span>
      </div>

      <div className="variation-board-frame" ref={boardFrameRef}>
        <Chessboard
          position={boardPosition}
          boardWidth={boardWidth}
          boardOrientation={orientation}
          showBoardNotation={true}
          arePiecesDraggable={false}
          customLightSquareStyle={{ backgroundColor: '#e9ddc7' }}
          customDarkSquareStyle={{ backgroundColor: '#9a7457' }}
          customBoardStyle={{ borderRadius: '6px', overflow: 'hidden' }}
        />
      </div>

      <div className="variation-controls">
        <button type="button" onClick={() => setPositionAt(currentIndex - 1)} disabled={currentIndex < 0} aria-label="Previous line move">‹</button>
        <button className="variation-play" type="button" onClick={() => setIsPlaying((playing) => !playing)} aria-label={isPlaying ? 'Pause variation' : 'Play variation'}>
          {isPlaying ? 'Ⅱ' : '▶'}
        </button>
        <button type="button" onClick={() => setPositionAt(currentIndex + 1)} disabled={currentIndex >= line.length - 1} aria-label="Next line move">›</button>
        <button className="variation-flip" type="button" onClick={() => setBoardOrientation((side) => side === 'white' ? 'black' : 'white')} aria-label="Flip variation board">⇅</button>
        <span>{currentIndex < 0 ? 'Start' : `${currentIndex + 1} / ${line.length}`}</span>
      </div>

      <div className="variation-moves" aria-label={`Moves in variation ${gameIx + 1}`}>
        {line.map((move, index) => (
          <button type="button" key={`${move.lan}-${index}`} className={currentIndex === index ? 'is-current' : ''} onClick={() => setPositionAt(index)}>
            {index % 2 === 0 && <small>{Math.floor(index / 2) + 1}.</small>}{move.san}
          </button>
        ))}
      </div>

      <div className="variation-chart"><EvalGraph history={line} evals={gameData.evaluations} /></div>

      <div className="variation-footer">
        <label htmlFor={`speed-${gameIx}`}>Speed</label>
        <input id={`speed-${gameIx}`} type="range" min="0.5" max="6" step="0.5" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} />
        <span>{speed}s</span>
        <button type="button" className="quiet-button use-line-button" onClick={handleUsePosition}>Study this position <span aria-hidden="true">→</span></button>
      </div>
    </article>
  );
};

export default function PreviewGames({ games, setCurrentGame, orientation }) {
  return (
    <div className="variation-grid">
      {games.map((gameData, index) => (
        <PreviewGame
          key={`${gameData.startingPosition}-${index}`}
          gameData={gameData}
          gameIx={index}
          setCurrentGame={setCurrentGame}
          boardOrientation={orientation}
        />
      ))}
    </div>
  );
}
