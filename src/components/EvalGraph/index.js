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
        <polygon
          points={points[0].x + ',56 ' + path + ' ' + points[points.length - 1].x + ',56'}
          fill="#e4ebdf"
        />
        <path d="M0 28H300" stroke="#b7c1b4" strokeDasharray="3 4" />
        <polyline fill="none" stroke="#638168" strokeWidth="2" points={path} />
        {points.map(({ x, y, label }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={ply === i + 1 ? 4.3 : 2.5}
            fill={ply === i + 1 ? '#a0692b' : '#59765f'}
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
