import { useEffect, useMemo, useRef } from 'react';
import Chart from 'chart.js/auto';
import { parseCentipawn } from '../../utils';

export default function EvalGraph({ evals = [], history = [] }) {
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const renderKey = useMemo(() => `${evals.join(',')}|${history.length}`, [evals, history.length]);

  useEffect(() => {
    const canvas = chartRef.current;
    if (!canvas) return undefined;
    chartInstanceRef.current?.destroy();

    const ctx = canvas.getContext('2d');
    chartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: history.map((move, index) => `${Math.floor(index / 2) + 1}${index % 2 === 0 ? '.' : '…'} ${move.san}`),
        datasets: [{
          data: evals.map((evaluation) => Number(parseCentipawn(evaluation))),
          borderColor: '#2c855e',
          borderWidth: 2,
          pointRadius: 2.5,
          pointHoverRadius: 4,
          pointBackgroundColor: (context) => (context.raw ?? 0) >= 0 ? '#2c855e' : '#bf6756',
          pointBorderColor: '#fffdf8',
          tension: 0.32,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#17251f',
            titleColor: '#e8eee8',
            bodyColor: '#d5ddd7',
            displayColors: false,
            callbacks: {
              label: (context) => ` ${context.parsed.y > 0 ? '+' : ''}${context.parsed.y.toFixed(2)} pawns`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { display: false },
            border: { display: false },
          },
          y: {
            grid: { color: 'rgba(48, 61, 53, 0.09)' },
            border: { display: false },
            ticks: {
              color: '#8b948c',
              font: { size: 10, family: 'DM Mono, monospace' },
              maxTicksLimit: 4,
              callback: (value) => `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(1)}`,
            },
          },
        },
      },
    });

    return () => {
      chartInstanceRef.current?.destroy();
      chartInstanceRef.current = null;
    };
  }, [renderKey, evals, history]);

  return <div className="eval-graph"><canvas ref={chartRef} role="img" aria-label="Evaluation graph across the moves of the game" />{evals.length === 0 && <span className="chart-empty-label">Load a game to see its evaluation timeline</span>}</div>;
}
