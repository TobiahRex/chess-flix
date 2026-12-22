import { useDispatch, useSelector } from 'react-redux';
import { newGame, reviewExample } from './application/state';
import CurrentGame from './components/CurrentGame';
import GameSubmission from './components/GameSubmission';
import GameData from './components/GameData';
import ChessData from './components/ChessData';
import './App.css';

const tools = {
  import: { title: 'Import a game', Component: GameSubmission },
  archive: { title: 'Game archive', Component: ChessData },
  notation: { title: 'Export notation', Component: GameData },
};

export default function App() {
  const dispatch = useDispatch();
  const view = useSelector((s) => s.view);
  const revision = useSelector((s) => s.review.revision);
  const tool = tools[view];
  return (
    <>
      <header className="masthead">
        <div className="mast-inner">
          <a className="brand" href="#study" aria-label="Chess Flix study">
            <span aria-hidden="true">♞</span>chess<em>flix</em>
          </a>
          <details key={view + revision} className="game-menu">
            <summary>
              Game menu <span aria-hidden="true">⌄</span>
            </summary>
            <nav aria-label="Game menu">
              <button onClick={() => dispatch(newGame())}>New game</button>
              <a href="#import">Import PGN or FEN</a>
              <a href="#archive">Chess.com archive</a>
              <a href="#notation">Export notation</a>
              <button onClick={() => dispatch(reviewExample())}>Open narrated example</button>
            </nav>
          </details>
        </div>
      </header>
      <main className="app-main">
        <div className="study-page" aria-hidden={tool ? true : undefined} inert={tool ? '' : undefined}>
          <CurrentGame />
        </div>
        {tool && (
          <section className="library-view">
            <a className="back-link" href="#study">
              ← Back to study
            </a>
            <h1>{tool.title}</h1>
            <div className="library-paper">
              <tool.Component />
            </div>
          </section>
        )}
      </main>
    </>
  );
}
