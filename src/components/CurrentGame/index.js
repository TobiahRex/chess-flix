import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Chess } from 'chess.js';
import EvalGraph from '../EvalGraph';
import { MoveStory, EvidenceBoards } from './MoveStory';
import StudyBoard from '../StudyBoard';
import { actions, currentFen, evaluate, movePiece, newGame, reviewExample } from '../../application/state';
import { formatScore, groupMoves, moveNumber } from '../../domain/study';

export default function CurrentGame() {
  const dispatch = useDispatch();
  const { study, revision, clock: playback, evaluation: evaluations, orientation, promotion } = useSelector((state) => state.review);
  const fen = useSelector(currentFen);
  const { history, headers } = study;
  const { ply } = playback;
  const score = ply ? evaluations.scores[ply - 1] : evaluations.start;
  const isWhiteTurn = fen.split(' ')[1] === 'w';
  const topPlayer = orientation === 'white' ? 'Black' : 'White';
  const bottomPlayer = orientation === 'white' ? 'White' : 'Black';
  const bottomToMove = isWhiteTurn === (orientation === 'white');
  const playerName = (color) => [headers[color] || color, headers[`${color}Elo`]].filter(Boolean).join(' · ');
  const seek = (value) => dispatch(actions.seek({ id: 'review', ply: value }));

  function drop(from, to) {
    const legal = new Chess(fen).moves({ square: from, verbose: true }).filter((move) => move.to === to);
    if (!legal.length) return false;
    dispatch(movePiece({ from, to }));
    return !legal[0].promotion;
  }

  return (
    <section className="current-game panel" aria-labelledby="review-title">
      <div className="review-card-header">
        <div>
          <div className="section-kicker">THE GAME, MOVE BY MOVE</div>
          <h2 id="review-title">Game review</h2>
        </div>
        <button className="quiet-button" type="button" onClick={() => dispatch(newGame())}>
          <span aria-hidden="true">＋</span> New game
        </button>
      </div>

      <div className="review-board-layout">
        <div className="board-column">
          <div className={`evaluation-banner ${score?.value > 0 ? 'is-positive' : score?.value < 0 ? 'is-negative' : ''}`}>
            <span className="evaluation-label"><span className="live-dot" /> POSITION EVALUATION</span>
            <strong aria-live="polite">{evaluations.pending && !score ? '…' : formatScore(score)}</strong>
            <span className="evaluation-side">{evaluations.error ? 'Evaluation unavailable' : score?.type === 'mate' ? 'Checkmate · White perspective' : 'Pawns · White perspective'}</span>
          </div>

          {evaluations.error && <div className="form-error" role="alert">{evaluations.error} <button className="quiet-button" onClick={() => dispatch(evaluate())}>Retry evaluation</button></div>}

          <div className="board-player player-top">
            <span className="player-piece" aria-hidden="true">{topPlayer === 'Black' ? '♟' : '♙'}</span>
            <span>{playerName(topPlayer)}</span>
            <small>{topPlayer}</small>
          </div>

          <StudyBoard key={revision} id="review" position={fen} boardOrientation={orientation} animationDuration={playback.playing ? 250 : 0} onPieceDrop={drop} />
          {promotion && (
            <div role="group" aria-label="Choose promotion piece">
              {Object.entries({ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }).map(([piece, name]) => (
                <button className="quiet-button" key={piece} onClick={() => dispatch(movePiece({ ...promotion, promotion: piece }))}>{name}</button>
              ))}
              <button className="quiet-button" onClick={() => dispatch(actions.promotion(null))}>Cancel</button>
            </div>
          )}

          <div className="board-player player-bottom">
            <span className="player-piece" aria-hidden="true">{bottomPlayer === 'White' ? '♙' : '♟'}</span>
            <span>{playerName(bottomPlayer)}</span>
            <small>{bottomPlayer}</small>
            <span className={`turn-indicator ${bottomToMove ? 'is-active' : ''}`}>
              {bottomToMove ? 'TO MOVE' : ''}
            </span>
          </div>

          <div className="board-controls" aria-label="Game playback controls">
            <button type="button" onClick={() => seek(0)} disabled={!ply} aria-label="Go to start" title="Go to start">|‹</button>
            <button type="button" onClick={() => seek(ply - 1)} disabled={!ply} aria-label="Previous move" title="Previous move">‹</button>
            <button className="play-button" type="button" onClick={() => dispatch(actions.toggle('review'))} disabled={!history.length} aria-label={playback.playing ? 'Pause game' : 'Play game'} title={playback.playing ? 'Pause' : 'Play'}>
              {playback.playing ? 'Ⅱ' : '▶'}
            </button>
            <button type="button" onClick={() => seek(ply >= history.length ? 1 : ply + 1)} disabled={!history.length} aria-label="Next move" title="Next move">›</button>
            <button className="flip-button" type="button" onClick={() => dispatch(actions.flip('review'))} aria-label="Flip board" title="Flip board">⇅ <span>Flip board</span></button>
            <span className="move-position">{history.length ? `${ply ? moveNumber(history[ply - 1]) : 'Start'} / ${moveNumber(history[history.length - 1])}` : '— / —'}</span>
          </div>

          <div className="playback-speed">
            <label htmlFor="speed-current-game">Playback speed</label>
            <input
              id="speed-current-game"
              type="range"
              min="0.5"
              max="5"
              step="0.5"
              value={playback.speed}
              onChange={(event) => dispatch(actions.speed({ id: 'review', value: Number(event.target.value) }))}
            />
            <span>{playback.speed}s / move</span>
          </div>

          <div className="evaluation-chart-card">
            <div className="chart-heading"><span>Evaluation over time</span><small>White advantage ↑</small></div>
            <EvalGraph scores={evaluations.scores} history={history} />
          </div>
        </div>

        <aside className="move-panel" aria-label="Move list">
          <MoveStory />
          <div className="move-panel-heading">
            <div><span className="section-kicker">FOLLOW THE STORY</span><h3>Moves</h3></div>
            <span className="count-pill">{history.length} ply</span>
          </div>
          {history.length ? (
            <div className="move-list">
              {groupMoves(history).map((row) => (
                <div className="move-row" key={row.number}>
                  <span className="move-number">{row.number}.</span>
                  {['w', 'b'].map((color) => {
                    const index = row[color];
                    if (index === undefined) return <span key={color} className="empty-move">·</span>;
                    return <button key={color} type="button" className={ply === index + 1 ? 'is-current' : ''}
                      aria-current={ply === index + 1 ? 'step' : undefined} onClick={() => seek(index + 1)}>{history[index].san}</button>;
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="moves-empty"><span aria-hidden="true">♟</span><strong>Every review starts somewhere.</strong><small>Load a PGN to step through the moves, or make a move on the board.</small><button className="quiet-button" onClick={() => dispatch(reviewExample())}>Try a narrated game</button></div>
          )}
          <div className="turn-note">
            <span className={`turn-dot ${isWhiteTurn ? 'white-turn' : 'black-turn'}`} />
            {isWhiteTurn ? 'White' : 'Black'} to move
          </div>
        </aside>
      </div>
      <EvidenceBoards />
    </section>
  );
}
