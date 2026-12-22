import { useDispatch, useSelector } from 'react-redux';
import { actions, analyze, explore } from '../../application/state';
import { formatScore } from '../../domain/study';

export default function AnalysisControls() {
  const dispatch = useDispatch();
  const { depth, previewCount } = useSelector((s) => s.options);
  const { games, suggestions, pending, finished, error } = useSelector((s) => s.lines);
  const count = Math.max(games.length, suggestions.length);
  return (
    <section className="analysis-panel" aria-label="Engine lines">
      <h2>Explore this position</h2>
      <div className="analysis-settings">
        {[
          ['Line length', 'depth', depth, 40],
          ['Candidate lines', 'previewCount', previewCount, 6],
        ].map(([label, name, value, max]) => (
          <label key={name}>
            {label}
            <strong>
              {value}
              {name === 'depth' && ' ply'}
            </strong>
            <input
              type="range"
              min="1"
              max={max}
              value={value}
              onChange={(e) => dispatch(actions.option({ name, value: Number(e.target.value) }))}
            />
          </label>
        ))}
      </div>
      <button
        className="primary-button analyze-button"
        disabled={pending}
        onClick={() => dispatch(analyze())}
      >
        {pending ? 'Analyzing…' : 'Analyze position'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {pending && (
        <p className="status" role="status">
          {count ? 'Building continuations…' : 'Ranking legal moves…'}
        </p>
      )}
      {finished && !count && <p role="status">This position has ended. There are no candidate lines.</p>}
      <div className="candidate-list">
        {Array.from({ length: count }, (_, rank) => {
          const candidate = games[rank]?.study || suggestions[rank];
          const [first, ...rest] = candidate.history;
          return (
            <button
              key={first.lan}
              className="candidate"
              onClick={() => dispatch(explore({ source: 'candidate', rank }))}
            >
              <span className="rank">{rank + 1}</span>
              <span>
                <strong>{first.san}</strong>
                <small>{rest.map((m) => m.san).join(' ') || 'Study this move'}</small>
              </span>
              <span>{games[rank] && formatScore(games[rank].scores[0])} ↗</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
