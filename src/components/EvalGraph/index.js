import { formatScore, moveLabel } from '../../domain/study';

export default function EvalGraph({ scores, history, ply, onSeek }) {
  if (!scores.length) return <div className="graph-empty">Move evaluations appear here.</div>;
  const maximum = Math.max(100, ...scores.filter((s) => s.type === 'cp').map((s) => Math.abs(s.value)));
  const count = history.length;
  const points = scores.map((score, index) => {
    const fraction = score.type === 'cp' ? score.value / maximum : score.winner === 'white' ? 1 : -1;
    return {
      x: ((index + 0.5) / count) * 300,
      y: 28 - fraction * 23,
      label: moveLabel(history[index]) + ' · ' + formatScore(score),
    };
  });
  const path = points.map(({ x, y }) => x + ',' + y).join(' ');
  return (
    <div className="eval-graph">
      <svg
        viewBox="0 0 300 56"
        preserveAspectRatio="none"
        role="img"
        aria-label="Evaluation across the game"
      >
        <path d="M0 28H300" stroke="#999" strokeDasharray="3 4" />
        <polyline fill="none" stroke="currentColor" strokeWidth="2" points={path} />
        {points.map(({ x, y, label }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={ply === i + 1 ? 4.3 : 2.5}
            fill={ply === i + 1 ? 'currentColor' : '#666'}
          >
            <title>{label}</title>
          </circle>
        ))}
      </svg>
      <div className="graph-targets" style={{ gridTemplateColumns: 'repeat(' + count + ', 1fr)' }}>
        {points.map(({ label }, i) => (
          <button
            key={i}
            aria-label={'Review ' + label}
            title={label}
            tabIndex={-1}
            onClick={() => onSeek(i + 1)}
          />
        ))}
      </div>
    </div>
  );
}
