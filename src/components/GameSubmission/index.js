import React, { useState } from 'react';

const SAMPLE_PGN = `[Event "Example game"]
[White "Player One"]
[Black "Player Two"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7`;

const GameSubmission = ({ handleGameSubmission, error }) => {
  const [text, setText] = useState(SAMPLE_PGN);

  const handleSubmit = (event) => {
    event.preventDefault();
    handleGameSubmission(text);
  };

  return (
    <section className="panel import-panel" id="study-tools" aria-labelledby="import-title">
      <div className="panel-heading">
        <span className="step-number">01</span>
        <div><span className="section-kicker">BRING IN A GAME</span><h2 id="import-title">Start with a position</h2></div>
      </div>
      <p className="panel-description">Paste a PGN to review a full game, or a FEN to study one position.</p>
      <form onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="game-input">Game in PGN or FEN format</label>
        <textarea
          id="game-input"
          className="notation-input"
          placeholder="Paste a PGN or FEN here…"
          value={text}
          rows={6}
          spellCheck="false"
          onChange={(event) => setText(event.target.value)}
        />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button import-button" type="submit" disabled={!text.trim()}>
          Load into review <span aria-hidden="true">→</span>
        </button>
      </form>
      <div className="input-hint"><span className="hint-dot" /> PGN and FEN positions are supported</div>
    </section>
  );
};

export default GameSubmission;
