import { useDispatch, useSelector } from 'react-redux';
import { actions, importStudy } from '../../application/state';

export default function GameSubmission() {
  const dispatch = useDispatch();
  const text = useSelector((s) => s.review.draft);
  const error = useSelector((s) => s.review.importError);
  return (
    <section className="panel import-panel" id="study-tools" aria-labelledby="import-title">
      <div className="panel-heading">
        <span className="step-number">01</span>
        <div><span className="section-kicker">BRING IN A GAME</span><h2 id="import-title">Start with a position</h2></div>
      </div>
      <p className="panel-description">Paste a PGN to review a full game, or a FEN to study one position.</p>
      <div role="group" aria-labelledby="import-title">
        <label className="sr-only" htmlFor="game-input">Game in PGN or FEN format</label>
        <textarea
          id="game-input"
          className="notation-input"
          placeholder="Paste a PGN or FEN here…"
          value={text}
          rows={6}
          spellCheck="false"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'import-error' : undefined}
          onChange={(event) => dispatch(actions.editDraft(event.target.value))}
        />
        {error && <p id="import-error" className="form-error" role="alert">{error}</p>}
        <button className="primary-button import-button" type="button" onClick={() => dispatch(importStudy(text))} disabled={!text.trim()}>
          Load into review <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
