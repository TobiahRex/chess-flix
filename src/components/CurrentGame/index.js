import { useSelector } from 'react-redux';
import { gameTitle } from '../../domain/study';
import { Comparison, ComparisonPlayback } from '../Decisions/Comparison';
import BoardSurface from './BoardSurface';
import Playback from './Playback';
import PositionTree from './PositionTree';
import ReviewPanel from './ReviewPanel';
import { LayerNavigation } from './LayerControls';

function StudyHeading() {
  const game = useSelector((s) => s.tree.nodes[0]?.study || s.review.study);
  const decisionTitle = useSelector((s) => s.decision?.record.title);
  const result = { '1-0': 'White wins', '0-1': 'Black wins', '1/2-1/2': 'Draw' }[game.headers.Result];
  return (
    <header className="row">
      <h1 id="study-title">{decisionTitle || gameTitle(game)}</h1>
      {!decisionTitle && (
        <small>
          {game.history.length} half-moves{result && ' · ' + result}
        </small>
      )}
    </header>
  );
}

function StudyTransport() {
  const clock = useSelector((s) => s.review.clock);
  const history = useSelector((s) => s.review.study.history);
  return (
    <>
      <Playback clock={clock} history={history} />
      <PositionTree />
    </>
  );
}

export default function CurrentGame() {
  const comparing = useSelector((s) => Boolean(s.decision));
  return (
    <section className="stack" aria-labelledby="study-title">
      <StudyHeading />
      <LayerNavigation />
      <div className="workspace">
        <section className="stack" aria-label="Study board">
          <BoardSurface />
          {comparing ? <ComparisonPlayback /> : <StudyTransport />}
        </section>
        <aside className="stack" aria-label="Position details">
          {comparing ? <Comparison /> : <ReviewPanel />}
        </aside>
      </div>
    </section>
  );
}
