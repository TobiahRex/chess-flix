import { memo } from 'react';
import { formatScore, moveLabel } from '../../domain/study';

export default memo(function EvalGraph({ scores = [], history }) {
  if (!scores.length) return <div className="eval-graph"><span className="chart-empty-label">No move evaluations yet</span></div>;
  const maximum = Math.max(1, ...scores.filter((s) => s.type === 'cp').map((s) => Math.abs(s.value / 100)));
  const points = scores.map((score, index) => {
    const value = score.type === 'cp' ? score.value / 100 : (score.winner === 'white' ? maximum : -maximum);
    return { x: 32 + 263 * index / Math.max(1, history.length - 1), y: 48 - value / maximum * 38,
      label: `${moveLabel(history[index])} · ${formatScore(score)}`, value };
  });
  return <div className="eval-graph">
    <svg viewBox="0 0 300 96" width="100%" height="100%" preserveAspectRatio="none" role="img" aria-label="Evaluation graph across the moves of the game">
      {[10, 48, 86].map((y, i) => <g key={y}>
        <line x1="29" x2="298" y1={y} y2={y} stroke="#dce3d9" />
        <text x="2" y={y + 3} fontSize="9" fill="#768378">{[maximum, 0, -maximum][i].toFixed(1)}</text>
      </g>)}
      <polyline fill="none" stroke="#2c855e" strokeWidth="2" points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
      {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill={p.value < 0 ? '#bf6756' : '#2c855e'}><title>{p.label}</title></circle>)}
    </svg>
  </div>;
});
