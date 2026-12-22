import React, { useEffect, useState } from 'react';

export default function GameData({ gameData }) {
  const [format, setFormat] = useState('pgn');
  const [copied, setCopied] = useState(false);
  const game = gameData?.game;
  const pgn = game?.pgn() || '';
  const fen = game?.fen() || '';
  const value = format === 'fen' ? fen : pgn;

  useEffect(() => {
    setFormat(gameData?.type === 'fen' ? 'fen' : 'pgn');
    setCopied(false);
  }, [gameData?.game, gameData?.type]);

  const copyNotation = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      setCopied(false);
    }
  };

  return (
    <details className="panel notation-panel">
      <summary>
        <span><span className="section-kicker">TAKE IT WITH YOU</span><strong>Game notation</strong></span>
        <span className="details-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="notation-content">
        <div className="segmented-control" aria-label="Notation format">
          <button type="button" className={format === 'pgn' ? 'is-selected' : ''} onClick={() => setFormat('pgn')}>PGN</button>
          <button type="button" className={format === 'fen' ? 'is-selected' : ''} onClick={() => setFormat('fen')}>FEN</button>
        </div>
        <label className="sr-only" htmlFor="game-notation">Current game notation</label>
        <textarea id="game-notation" value={value} rows={3} readOnly placeholder="Load a game or position to see its notation." />
        <button type="button" className="quiet-button copy-button" onClick={copyNotation} disabled={!value}>
          {copied ? 'Copied' : `Copy ${format.toUpperCase()}`}
          <span aria-hidden="true">{copied ? '✓' : '↗'}</span>
        </button>
      </div>
    </details>
  );
}
