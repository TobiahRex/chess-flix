import { useSelector } from 'react-redux';
import CurrentGame from './components/CurrentGame';
import GameSubmission from './components/GameSubmission';
import GameData from './components/GameData';
import ChessData from './components/ChessData';
import GameMenu from './components/GameMenu';
import SavedDecisions from './components/Decisions/SavedDecisions';
import './App.css';

const tools = {
  import: { title: 'Import a game', Component: GameSubmission },
  archive: { title: 'Game archive', Component: ChessData },
  notation: { title: 'Export notation', Component: GameData },
  decisions: { title: 'Saved decisions', Component: SavedDecisions },
};

export default function App() {
  const tool = tools[useSelector((s) => s.view)];
  return (
    <>
      <header className="app-header row">
        <a href="#study">Chess Flix</a>
        <GameMenu />
      </header>
      <main>
        <div className="study-page" aria-hidden={tool ? true : undefined} inert={tool ? '' : undefined}>
          <CurrentGame />
        </div>
        {tool && (
          <section className="stack">
            <a href="#study">Back to study</a>
            <h1>{tool.title}</h1>
            <tool.Component />
          </section>
        )}
      </main>
    </>
  );
}
