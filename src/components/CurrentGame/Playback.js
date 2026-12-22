import { useDispatch } from 'react-redux';
import { actions } from '../../application/state';
import { moveLabel } from '../../domain/study';

export default function Playback({ clock, history }) {
  const dispatch = useDispatch();
  const seek = (ply) => dispatch(actions.seek({ ply }));
  return (
    <div className="playback">
      <input
        type="range"
        aria-label="Study timeline"
        min="0"
        max={history.length || 1}
        value={clock.ply}
        disabled={!history.length}
        onChange={(e) => seek(Number(e.target.value))}
      />
      <div className="transport">
        <select
          className="move-picker"
          aria-label="Choose a move"
          value={clock.ply}
          onChange={(e) => seek(Number(e.target.value))}
        >
          <option value="0">Start</option>
          {history.map((m, i) => (
            <option key={i} value={i + 1}>
              {moveLabel(m)}
            </option>
          ))}
        </select>
        <div className="transport-buttons">
          <button disabled={!clock.ply} aria-label="Go to start" onClick={() => seek(0)}>
            ⇤
          </button>
          <button disabled={!clock.ply} aria-label="Previous move" onClick={() => seek(clock.ply - 1)}>
            ‹
          </button>
          <button
            className="play-button"
            disabled={!history.length}
            aria-label={clock.playing ? 'Pause game' : 'Play game'}
            onClick={() => dispatch(actions.toggle())}
          >
            {clock.playing ? 'Ⅱ' : '▶'}
          </button>
          <button
            disabled={clock.ply >= history.length}
            aria-label="Next move"
            onClick={() => seek(clock.ply + 1)}
          >
            ›
          </button>
        </div>
        <select
          aria-label="Playback speed"
          value={clock.speed}
          onChange={(e) => dispatch(actions.speed({ value: Number(e.target.value) }))}
        >
          {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((v) => (
            <option key={v} value={v}>
              {v}s
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
