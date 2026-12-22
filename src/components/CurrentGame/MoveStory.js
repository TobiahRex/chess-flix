import { useDispatch, useSelector } from 'react-redux';
import { activeNode } from '../../application/positionTree';
import { actions, explore } from '../../application/state';
import { moveLabel } from '../../domain/study';
import { isExampleMoment } from '../../domain/example';

export default function MoveStory({ turn, path }) {
  const dispatch = useDispatch();
  const {
    study,
    clock: { ply },
    evaluation,
  } = useSelector((s) => s.review);
  const node = useSelector(activeNode);
  const branch = node && node.parent !== null;
  const showingPath = useSelector((s) => s.showPath);
  const move = study.history[ply - 1];
  const story = evaluation.stories[ply - 1];
  const example = isExampleMoment(study, ply);
  const next = study.history[ply];
  const title = example
    ? 'One square too far.'
    : story?.title || (move ? moveLabel(move) : 'Starting position');
  const detail = example
    ? 'White pushes the g-pawn past g3. It can no longer block the diagonal. Black’s queen can now give checkmate on h4.'
    : story?.detail ||
      (move
        ? evaluation.pending
          ? 'Stockfish is reading this move…'
          : 'The explanation is unavailable for this move.'
        : next
          ? 'Step forward to review the first move.'
          : 'Move a piece to start your game.');
  const followsGame = next && (!story?.reply?.length || next.lan === story.reply[0]);
  const differentReply = story?.reply?.some((uci, index) => uci !== study.history[ply + index]?.lan);
  return (
    <section className="move-story" aria-label="Move explanation">
      <div className="move-context">
        <strong>{move ? moveLabel(move) : 'Start'}</strong>
        {branch ? (
          <span>{node.label}</span>
        ) : (
          (example || turn?.ply === ply) && <span className="moment">Turning point</span>
        )}
      </div>
      <h2>{title}</h2>
      <p>{detail}</p>
      <div className="story-controls">
        {followsGame && (
          <button className="primary-button" onClick={() => dispatch(actions.seek({ ply: ply + 1 }))}>
            {ply ? 'Play the reply' : 'First move'} →
          </button>
        )}
        {differentReply && (
          <button
            className={followsGame ? 'text-button' : 'primary-button'}
            onClick={() => dispatch(explore({ source: 'after' }))}
          >
            Explore engine reply →
          </button>
        )}
        {path && (
          <button
            className="outline-button"
            aria-pressed={showingPath}
            onClick={() => dispatch(actions.pathToggled())}
          >
            {showingPath ? 'Hide path' : 'Show path'}
          </button>
        )}
        {example && !branch ? (
          <button className="text-button" onClick={() => dispatch(explore({ source: 'example' }))}>
            Try 2. g3 ↗
          </button>
        ) : (
          story?.preferred?.length > 0 && (
            <button className="text-button" onClick={() => dispatch(explore({ source: 'before' }))}>
              Compare moves ↗
            </button>
          )
        )}
      </div>
    </section>
  );
}
