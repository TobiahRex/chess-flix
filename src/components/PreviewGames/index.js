import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions, studyLine } from '../../application/state';
import { formatScore, moveLabel, positionAt } from '../../domain/study';
import StudyBoard from '../StudyBoard';
import EvalGraph from '../EvalGraph';

const PreviewGame = React.memo(function PreviewGame({ gameData, gameIx }) {
  const dispatch = useDispatch();
  const mainSide = useSelector((state) => state.review.orientation);
  const { study, clock: playback, flipped, scores } = gameData;
  const { ply } = playback;
  const orientation = flipped ? (mainSide === 'white' ? 'black' : 'white') : mainSide;
  const line = study.history;
  const boardPosition = positionAt(study, ply);
  const score = scores[ply - 1];
  const seek = (value) => dispatch(actions.seek({ id: gameIx, ply: value }));

  return (
    <article className="variation-card">
      <div className="variation-card-heading">
        <div><span className="section-kicker">CANDIDATE LINE</span><h3>Variation {String(gameIx + 1).padStart(2, '0')}</h3></div>
        <span className={`variation-evaluation ${score?.value > 0 ? 'is-positive' : score?.value < 0 ? 'is-negative' : ''}`}>
          {formatScore(score)}
        </span>
      </div>

      <StudyBoard compact id={`variation-${gameIx}`} position={boardPosition} boardOrientation={orientation} arePiecesDraggable={false} />

      <div className="variation-controls">
        <button type="button" onClick={() => seek(ply - 1)} disabled={!ply} aria-label="Previous line move">‹</button>
        <button className="variation-play" type="button" onClick={() => dispatch(actions.toggle(gameIx))} aria-label={playback.playing ? 'Pause variation' : 'Play variation'}>
          {playback.playing ? 'Ⅱ' : '▶'}
        </button>
        <button type="button" onClick={() => seek(ply + 1)} disabled={ply >= line.length} aria-label="Next line move">›</button>
        <button className="variation-flip" type="button" onClick={() => dispatch(actions.flip(gameIx))} aria-label="Flip variation board">⇅</button>
        <span>{!ply ? 'Start' : `${ply} / ${line.length}`}</span>
      </div>

      <div className="variation-moves" aria-label={`Moves in variation ${gameIx + 1}`}>
        {line.map((move, index) => (
          <button type="button" key={`${move.lan}-${index}`} className={ply === index + 1 ? 'is-current' : ''} onClick={() => seek(index + 1)}>
            {moveLabel(move)}
          </button>
        ))}
      </div>

      <div className="variation-chart"><EvalGraph history={line} scores={gameData.scores} /></div>

      <div className="variation-footer">
        <label htmlFor={`speed-${gameIx}`}>Speed</label>
        <input id={`speed-${gameIx}`} type="range" min="0.5" max="6" step="0.5" value={playback.speed} onChange={(event) => dispatch(actions.speed({ id: gameIx, value: Number(event.target.value) }))} />
        <span>{playback.speed}s</span>
        <button type="button" className="quiet-button use-line-button" onClick={() => dispatch(studyLine(gameIx))}>Study this position <span aria-hidden="true">→</span></button>
      </div>
    </article>
  );
});

export default function PreviewGames({ games }) {
  return (
    <div className="variation-grid">
      {games.map((gameData, index) => (
        <PreviewGame
          key={index}
          gameData={gameData}
          gameIx={index}
        />
      ))}
    </div>
  );
}
