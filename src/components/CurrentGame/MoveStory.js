import { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions } from '../../application/state';
import { formatScore, moveLabel, positionAt, variationStudy } from '../../domain/study';
import { turningPoint } from '../../domain/turningPoint';
import StudyBoard from '../StudyBoard';

export function MoveStory() {
  const dispatch = useDispatch();
  const { study, clock, evaluation, comparison } = useSelector((s) => s.review);
  const { ply } = clock;
  const story = evaluation.stories[ply - 1];
  const turn = useMemo(() => evaluation.pending || evaluation.error ? null : turningPoint(study.history, evaluation),
    [study.history, evaluation]);
  if (!study.history.length) return null;
  const before = ply === 1 ? evaluation.start : evaluation.scores[ply - 2];
  const score = evaluation.scores[ply - 1];
  return <section className="move-story" aria-label="Move explanation">
    <div className="story-heading"><h3>What changed</h3>
      {turn && <button className="quiet-button"
        onClick={() => dispatch(actions.seek({ id: 'review', ply: turn.ply }))}>Turning point · {moveLabel(study.history[turn.ply - 1])}</button>}
    </div>
    {!ply ? <p>Step forward to read the first move.</p> : story ? <>
      <h4>{story.title}</h4><p>{story.detail}</p>
      {before && score && <small>White’s evaluation &nbsp; {formatScore(before)} → {formatScore(score)}</small>}
      <div className="story-actions">
        {story.preferred.length > 0 && <button aria-pressed={comparison?.mode === 'before'}
          onClick={() => dispatch(actions.compare(comparison?.mode === 'before' ? null : 'before'))}>Compare moves</button>}
        {story.reply.length > 0 && <button aria-pressed={comparison?.mode === 'after'}
          onClick={() => dispatch(actions.compare(comparison?.mode === 'after' ? null : 'after'))}>Compare replies</button>}
      </div>
    </> : <p>{evaluation.pending ? 'Reading this move…' : 'The explanation is unavailable for this move.'}</p>}
  </section>;
}

export function EvidenceBoards() {
  const dispatch = useDispatch();
  const { study, clock: { ply }, evaluation, comparison, orientation } = useSelector((s) => s.review);
  const story = evaluation.stories[ply - 1];
  if (!comparison || !story) return null;
  const after = comparison.mode === 'after';
  const startPly = after ? ply : ply - 1;
  const start = positionAt(study, startPly);
  const engine = variationStudy({ startingPosition: start, moves: after ? story.reply : story.preferred });
  const played = study.history.slice(startPly, startPly + engine.history.length);
  const step = Math.min(comparison.step, engine.history.length);
  return <section className="evidence" aria-label="Continuation comparison">
    <div className="story-heading"><h3>{after ? 'Replies after' : 'Choices before'} {moveLabel(study.history[ply - 1])}</h3>
      <button className="quiet-button" onClick={() => dispatch(actions.compare(null))}>Close comparison</button></div>
    <div className="evidence-pair">{[['In the game', played], ['Stockfish line', engine.history]].map(([label, moves], index) => {
      const move = moves[Math.min(step, moves.length) - 1];
      return <div key={label}><h4>{label}</h4>
        <StudyBoard compact id={`evidence-${index}`} position={move?.after || start} boardOrientation={orientation}
          animationDuration={0} arePiecesDraggable={false} />
        <small>{step > moves.length ? 'End of recorded line' : move ? moveLabel(move) : 'Starting position'}</small>
      </div>;
    })}</div>
    <div className="evidence-controls">
      <button className="quiet-button" disabled={!step} onClick={() => dispatch(actions.compareStep(step - 1))}>Previous step</button>
      <span>{step} / {engine.history.length}</span>
      <button className="quiet-button" disabled={step === engine.history.length} onClick={() => dispatch(actions.compareStep(step + 1))}>Next step</button>
    </div>
  </section>;
}
