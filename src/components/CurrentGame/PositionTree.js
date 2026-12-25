import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions } from '../../application/state';
import { moveLabel } from '../../domain/study';
import { samePosition, traverse } from '../../domain/positionTree';

export function positionLabel(node) {
  const move = node.study.history[node.ply - 1];
  return move ? moveLabel(move) : 'Start';
}

export default function PositionTree() {
  const dispatch = useDispatch();
  const [expanded, setExpanded] = useState(false);
  const { nodes, active, order, storageError } = useSelector((s) => s.tree);
  const atSnapshot = useSelector((s) =>
    samePosition(s.tree.nodes[s.tree.active], s.review.study, s.review.clock.ply),
  );
  const ids = useMemo(() => (expanded ? traverse(nodes, order) : []), [expanded, nodes, order]);
  const current = ids.indexOf(active);
  const nextUnvisited = useMemo(
    () =>
      expanded ? traverse(nodes, 'breadth').find((id) => id !== active && !nodes[id].seen) : undefined,
    [expanded, nodes, active],
  );
  const visit = (id) => dispatch(actions.visited(id));
  return (
    <nav className="position-tree stack" aria-label="Position snapshots">
      <button onClick={() => dispatch(actions.savedPosition())}>Save position</button>
      <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
        <summary>
          Position tree <span>{nodes.length}</span>
        </summary>
        {expanded &&
          (nodes.length === 0 ? (
            <p>Save this position or analyze it to start a tree.</p>
          ) : (
            <>
              <div className="row">
                <select
                  aria-label="Traversal order"
                  value={order}
                  onChange={(e) => dispatch(actions.traversal(e.target.value))}
                >
                  <option value="breadth">Level order</option>
                  <option value="depth">Depth-first</option>
                </select>
                <small>
                  {atSnapshot ? 'At' : 'From'} #{active + 1}
                </small>
                <button
                  aria-label="Previous snapshot"
                  disabled={current <= 0}
                  onClick={() => visit(ids[current - 1])}
                >
                  ←
                </button>
                <button
                  aria-label="Next snapshot"
                  disabled={current >= ids.length - 1}
                  onClick={() => visit(ids[current + 1])}
                >
                  →
                </button>
              </div>
              <button disabled={nextUnvisited === undefined} onClick={() => visit(nextUnvisited)}>
                Next unvisited position
              </button>
              <ol className="tree-list scroll" aria-label="Snapshots in traversal order">
                {ids.map((id) => {
                  const node = nodes[id];
                  return (
                    <li key={id}>
                      <button
                        aria-current={id === active && atSnapshot ? 'location' : undefined}
                        onClick={() => visit(id)}
                        data-snapshot={id}
                        data-parent={node.parent}
                        data-level={node.level}
                      >
                        <span>Level {node.level} · </span>
                        <strong>{positionLabel(node)}</strong>
                        <small>
                          · #{id + 1}
                          {node.parent !== null && ' ← #' + (node.parent + 1)}
                        </small>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          ))}
      </details>
      {storageError && <p role="alert">{storageError}</p>}
    </nav>
  );
}
