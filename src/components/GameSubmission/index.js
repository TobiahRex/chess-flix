import { useDispatch, useSelector } from 'react-redux';
import { actions, importStudy } from '../../application/state';

export default function GameSubmission() {
  const dispatch = useDispatch();
  const text = useSelector((s) => s.review.draft);
  const error = useSelector((s) => s.review.importError);
  return (
    <section className="import-panel">
      <label htmlFor="game-input">Game or position</label>
      <p className="help">Paste PGN for a full game or FEN for a single position.</p>
      <textarea
        id="game-input"
        value={text}
        rows={8}
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'import-error' : undefined}
        onChange={(e) => dispatch(actions.editDraft(e.target.value))}
      />
      {error && (
        <p id="import-error" className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="primary-button import-button"
        disabled={!text.trim()}
        onClick={() => dispatch(importStudy(text))}
      >
        Open study →
      </button>
    </section>
  );
}
