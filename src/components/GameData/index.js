import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions, copy, currentNotation } from '../../application/state';

export default function GameData() {
  const dispatch = useDispatch();
  const { format, copyStatus } = useSelector((state) => state.review);
  const value = useSelector(currentNotation);

  return (
    <details className="panel notation-panel">
      <summary>
        <span><span className="section-kicker">TAKE IT WITH YOU</span><strong>Game notation</strong></span>
        <span className="details-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="notation-content">
        <div className="segmented-control" aria-label="Notation format">
          <button type="button" className={format === 'pgn' ? 'is-selected' : ''} onClick={() => dispatch(actions.format('pgn'))}>PGN</button>
          <button type="button" className={format === 'fen' ? 'is-selected' : ''} onClick={() => dispatch(actions.format('fen'))}>FEN</button>
        </div>
        <label className="sr-only" htmlFor="game-notation">Current game notation</label>
        <textarea id="game-notation" value={value} rows={3} readOnly placeholder="Load a game or position to see its notation." />
        <button type="button" className="quiet-button copy-button" onClick={() => dispatch(copy())} disabled={!value}>
          {copyStatus === 'Copied' ? copyStatus : `Copy ${format.toUpperCase()}`}
          <span aria-hidden="true">{copyStatus === 'Copied' ? '✓' : '↗'}</span>
        </button>
        {copyStatus && copyStatus !== 'Copied' && <p role="status">{copyStatus}</p>}
      </div>
    </details>
  );
}
