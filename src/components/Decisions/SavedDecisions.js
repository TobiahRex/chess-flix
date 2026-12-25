import { useDispatch, useSelector } from 'react-redux';
import { openSavedDecision } from '../../application/state';

export default function SavedDecisions() {
  const dispatch = useDispatch();
  const records = useSelector((s) => s.savedDecisions);
  const error = useSelector((s) => s.libraryError);
  if (error) return <p role="alert">Could not read saved decisions on this device.</p>;
  if (!records.length) return <p>Compare two moves and choose Save decision to keep them here.</p>;
  return (
    <ul className="stack">
      {records.map((record) => (
        <li key={record.id}>
          <button onClick={() => dispatch(openSavedDecision(record))}>
            {record.title} · {record.labels?.join(' or ') || record.moves.map((m) => m[0]).join(' or ')}
          </button>
          {record.note && <p>{record.note}</p>}
        </li>
      ))}
    </ul>
  );
}
