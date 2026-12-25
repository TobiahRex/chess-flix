import { useDispatch, useSelector } from 'react-redux';
import { newGame, reviewExample } from '../application/state';

export default function GameMenu() {
  const dispatch = useDispatch();
  const view = useSelector((s) => s.view);
  const revision = useSelector((s) => s.review.revision);
  return (
    <details className="game-menu" key={view + revision}>
      <summary>Game menu</summary>
      <nav aria-label="Game menu" className="row">
        <button onClick={() => dispatch(newGame())}>New game</button>
        <a href="#import">Import PGN or FEN</a>
        <a href="#archive">Chess.com archive</a>
        <a href="#notation">Export notation</a>
        <a href="#decisions">Saved decisions</a>
        <button onClick={() => dispatch(reviewExample())}>Open narrated example</button>
      </nav>
    </details>
  );
}
