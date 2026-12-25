import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { compare } from '../../application/state';
import { moveLabel } from '../../domain/study';

export default function CandidatePair({ entries, nodes }) {
  const dispatch = useDispatch();
  const [choices, setChoices] = useState([]);
  const ids = entries.map((entry) => entry.id);
  const first = ids.includes(choices[0]) ? choices[0] : ids[0];
  const second =
    ids.includes(choices[1]) && choices[1] !== first ? choices[1] : ids.find((id) => id !== first);
  if (second === undefined) return null;
  const pair = [first, second];
  const ready = pair.every((id) => entries.find((entry) => entry.id === id).score);
  return (
    <div className="row" role="group" aria-label="Pair of candidates">
      {pair.map((value, index) => (
        <label key={index}>
          {index === 0 ? 'A ' : 'B '}
          <select
            value={value}
            aria-label={index === 0 ? 'First candidate' : 'Second candidate'}
            onChange={(e) => {
              const chosen = Number(e.target.value);
              setChoices(
                index === 0
                  ? [chosen, chosen === second ? first : second]
                  : [chosen === first ? second : first, chosen],
              );
            }}
          >
            {ids.map((id) => (
              <option key={id} value={id}>
                {moveLabel(nodes[id].study.history[nodes[id].ply - 1])}
              </option>
            ))}
          </select>
        </label>
      ))}
      <button disabled={!ready} onClick={() => dispatch(compare({ ids: pair }))}>
        Compare choices
      </button>
    </div>
  );
}
