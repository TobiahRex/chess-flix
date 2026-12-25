import { useDispatch, useSelector } from 'react-redux';
import { actions } from '../../application/state';

export function PositionActions() {
  const dispatch = useDispatch();
  return (
    <>
      <button onClick={() => dispatch(actions.positionReset())}>Reset position</button>
      <button onClick={() => dispatch(actions.layerForked())}>Fork</button>
    </>
  );
}

export function LayerNavigation() {
  const dispatch = useDispatch();
  const { active, items } = useSelector((s) => s.layers);
  if (items.length === 1) return null;
  const layer = items[active];
  const children = items.map((item, id) => ({ ...item, id })).filter((item) => item.parent === active);
  const go = (id) => dispatch(actions.layerSelected(id));
  return (
    <nav className="row" aria-label="Study layers">
      <strong aria-current="location">{layer.label}</strong>
      {layer.parent !== null && <button onClick={() => go(layer.parent)}>Parent layer</button>}
      {children.length > 0 && (
        <select aria-label="Reopen fork" value="" onChange={(e) => go(Number(e.target.value))}>
          <option value="" disabled>Reopen fork…</option>
          {children.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      )}
    </nav>
  );
}
