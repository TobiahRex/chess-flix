import { useDispatch, useSelector } from 'react-redux';
import { retryReading } from '../../application/state';
import { readingKey } from '../../application/positionReading';

export default function PositionReading() {
  const dispatch = useDispatch();
  const key = useSelector(readingKey);
  const reading = useSelector((s) => s.reading);
  const playing = useSelector((s) => s.review.clock.playing);
  const entry = reading.key === key ? reading : {};
  return (
    <section className="move-story" aria-label="AI position story">
      <div className="move-context">
        <span>AI position reading</span>
      </div>
      <h2>How the position feels</h2>
      <div aria-live="polite">
        {playing ? (
          <p>Pause on a position to read its story.</p>
        ) : entry.error ? (
          <>
            <p className="form-error">{entry.error}</p>
            <button className="outline-button" onClick={() => dispatch(retryReading())}>
              Retry reading
            </button>
          </>
        ) : (
          <p>{entry.text || 'Reading the board…'}</p>
        )}
      </div>
    </section>
  );
}
