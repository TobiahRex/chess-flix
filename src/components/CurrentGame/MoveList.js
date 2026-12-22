import { memo, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { actions } from '../../application/state';
import { groupMoves } from '../../domain/study';

export default memo(function MoveList({ history, ply }) {
  const dispatch = useDispatch();
  const rows = useMemo(() => groupMoves(history), [history]);
  const seek = (target) => dispatch(actions.seek({ ply: target }));
  return (
    <div className="move-list">
      <div className="move-row column-labels"><span>No.</span><span>White</span><span>Black</span></div>
      {rows.map((row) => (
        <div className="move-row" key={row.number}>
          <span className="move-number">{row.number}.</span>
          {['w', 'b'].map((color) => {
            const index = row[color];
            if (index === undefined) return <span key={color} className="empty-move">·</span>;
            return <button key={color} type="button" className={ply === index + 1 ? 'is-current' : ''}
              aria-current={ply === index + 1 ? 'step' : undefined} onClick={() => seek(index + 1)}>{history[index].san}</button>;
          })}
        </div>
      ))}
    </div>
  );
});
