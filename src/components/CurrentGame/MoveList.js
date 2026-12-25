import { memo, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { actions } from '../../application/state';
import { groupMoves } from '../../domain/study';

export default memo(function MoveList({ history, ply }) {
  const dispatch = useDispatch();
  const rows = useMemo(() => groupMoves(history), [history]);
  const seek = (target) => dispatch(actions.seek({ ply: target }));
  return (
    <div className="move-list scroll"><table>
      <thead><tr><th>No.</th><th>White</th><th>Black</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.number}>
        <th scope="row">{row.number}</th>
        {['w','b'].map((color) => {
          const index = row[color];
          return <td key={color}>{index !== undefined && <button aria-current={ply === index + 1 ? 'step' : undefined}
            onClick={() => seek(index + 1)}>{history[index].san}</button>}</td>;
        })}
      </tr>)}</tbody>
    </table></div>
  );
});
