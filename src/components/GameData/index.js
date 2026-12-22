import { useDispatch, useSelector } from 'react-redux';
import { actions, copy, currentNotation } from '../../application/state';

export default function GameData() {
  const dispatch = useDispatch();
  const { format, copyStatus } = useSelector((s) => s.review);
  const value = useSelector(currentNotation);
  return (
    <section className="notation-panel">
      <div className="view-switch" role="group" aria-label="Notation format">
        {['pgn', 'fen'].map((f) => (
          <button key={f} aria-pressed={format === f} onClick={() => dispatch(actions.format(f))}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <label htmlFor="game-notation">
        {format === 'fen' ? 'Selected board position' : 'Current game and moves'}
      </label>
      <textarea id="game-notation" value={value} rows={7} readOnly />
      <button className="primary-button copy-button" disabled={!value} onClick={() => dispatch(copy())}>
        {copyStatus === 'Copied' ? 'Copied' : 'Copy ' + format.toUpperCase()}
      </button>
      {copyStatus && copyStatus !== 'Copied' && <p role="status">{copyStatus}</p>}
    </section>
  );
}
