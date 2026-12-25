import { useDispatch, useSelector } from 'react-redux';
import { actions, analyze } from '../../application/state';
import { currentAnalysis } from '../../application/positionTree';
import CandidatePair from '../Decisions/CandidatePair';
import { formatScore } from '../../domain/study';

export default function AnalysisControls() {
  const dispatch = useDispatch();
  const { depth, previewCount } = useSelector((s) => s.options);
  const { entries, pending, finished, error } = useSelector(currentAnalysis);
  const nodes = useSelector((s) => s.tree.nodes);
  const count = entries.length;
  return (
    <section className="stack" aria-label="Engine lines">
      <h2>Explore this position</h2>
      <div className="stack">
        {[
          ['Line length', 'depth', depth, 40],
          ['Candidate lines', 'previewCount', previewCount, 6],
        ].map(([label, name, value, max]) => (
          <label className="row" key={name}>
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
      <button disabled={pending} onClick={() => dispatch(analyze())}>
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
      {count > 0 && (
        <small>
          {entries.filter(({ id }) => nodes[id].seen).length} of {count} candidates viewed
        </small>
      )}
      <CandidatePair entries={entries} nodes={nodes} />
      <div className="stack">
        {entries.map(({ id, score }, rank) => {
          const node = nodes[id];
          const [first, ...rest] = node.study.history.slice(node.ply - 1);
          return (
            <button key={first.lan} className="candidate" onClick={() => dispatch(actions.visited(id))}>
              <span>{rank + 1}. </span>
              <span>
                <strong>{first.san}</strong>
                <small> {rest.map((m) => m.san).join(' ') || 'Study this move'}</small>
              </span>
              <span>{score && formatScore(score)} ↗</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
