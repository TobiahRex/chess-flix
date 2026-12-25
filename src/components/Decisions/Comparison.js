import { useDispatch, useSelector } from 'react-redux';
import { actions, saveTakeaway } from '../../application/state';

export function ComparisonPlayback() {
  const dispatch = useDispatch();
  const { lines, side, step } = useSelector((s) => s.decision);
  const length = lines[side].study.history.length;
  const seek = (n) => dispatch(actions.decisionStep(n));
  return (
    <div className="row" role="group" aria-label="Compare continuation">
      <button disabled={!step} onClick={() => seek(0)}>
        Starting position
      </button>
      <button disabled={!step} onClick={() => seek(step - 1)}>
        Previous step
      </button>
      <span>
        {step} / {length}
      </span>
      <button disabled={step === length} onClick={() => seek(step + 1)}>
        Next step
      </button>
    </div>
  );
}

export function Comparison() {
  const dispatch = useDispatch();
  const { record, lines, side, message } = useSelector((s) => s.decision);
  return (
    <section className="stack" aria-label="Decision comparison">
      <h2>What changes between these moves?</h2>
      {record.explanation && <p>{record.explanation}</p>}
      {lines.map((line, index) => (
        <div key={line.label} className="stack">
          <button aria-pressed={index === side} onClick={() => dispatch(actions.decisionSide(index))}>
            {index === 0 ? 'A' : 'B'} · {line.label}
          </button>
          <p>{line.description}</p>
        </div>
      ))}
      <label className="stack">
        My takeaway
        <textarea
          rows={2}
          value={record.note}
          onChange={(e) => dispatch(actions.decisionNote(e.target.value))}
        />
      </label>
      <div className="row">
        <button onClick={() => dispatch(saveTakeaway())}>Save decision</button>
        <button onClick={() => dispatch(actions.decisionClosed())}>Back to study</button>
      </div>
      <small role="status">{message}</small>
    </section>
  );
}
