import { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions, compare, evaluate } from '../../application/state';
import { storyEnabled } from '../../application/positionReading';
import { activeNode } from '../../application/positionTree';
import { turningPoint } from '../../domain/turningPoint';
import { formatScore, moveLabel } from '../../domain/study';
import AnalysisControls from '../AnalysisControls';
import EvalGraph from '../EvalGraph';
import { positionLabel } from './PositionTree';
import { replyPath } from '../../domain/example';
import MoveList from './MoveList';
import MoveStory from './MoveStory';
import PositionReading from './PositionReading';

function Evaluation({ history, ply, evaluation, turn }) {
  const dispatch = useDispatch();
  const score = ply ? evaluation.scores[ply - 1] : evaluation.start;
  const before = ply > 1 ? evaluation.scores[ply - 2] : evaluation.start;
  const seek = (value) => dispatch(actions.seek({ ply: value }));
  return (
    <section className="evaluation-banner stack">
      <div className="row">
        <h3>Evaluation</h3>
        <strong aria-live="polite">{score ? formatScore(score) : evaluation.pending ? '…' : '—'}</strong>
      </div>
      <EvalGraph scores={evaluation.scores} history={history} ply={ply} onSeek={seek} />
      <small>
        White’s perspective
        {ply > 0 && before && score ? ' · ' + formatScore(before) + ' → ' + formatScore(score) : ''}
      </small>
      {turn && turn.ply !== ply && (
        <button onClick={() => seek(turn.ply)}>
          Turning point · {moveLabel(history[turn.ply - 1])}
        </button>
      )}
    </section>
  );
}

function GameReview() {
  const {
    study,
    clock: { ply },
    evaluation,
  } = useSelector((s) => s.review);
  const turn = useMemo(
    () => (evaluation.pending || evaluation.error ? null : turningPoint(study.history, evaluation)),
    [study.history, evaluation],
  );
  return (
    <>
      <MoveStory path={replyPath(study, ply, evaluation)} turn={turn} />
      <section className="stack">
        <h3>Move list</h3>
        <MoveList history={study.history} ply={ply} />
      </section>
      <Evaluation history={study.history} ply={ply} evaluation={evaluation} turn={turn} />
    </>
  );
}

export default function ReviewPanel() {
  const dispatch = useDispatch();
  const tab = useSelector((s) => s.tab);
  const active = useSelector(activeNode);
  const parent = useSelector((s) => s.tree.nodes[active?.parent]);
  const siblings = parent?.analysis.entries;
  const other =
    siblings?.some((entry) => entry.id === active.id && entry.score) &&
    siblings.find((entry) => entry.id !== active.id && entry.score);
  const error = useSelector((s) => s.review.evaluation.error);
  const tabs = [
    ['review', parent ? 'Line review' : 'Game review'],
    ['lines', 'Engine lines'],
  ];
  if (storyEnabled) tabs.push(['story', 'Position story']);
  return (
    <>
      {parent && (
        <button className="back-to-game" onClick={() => dispatch(actions.returned())}>
          Return to {positionLabel(parent)} · #{parent.id + 1}
        </button>
      )}
      {other && (
        <button onClick={() => dispatch(compare({ parentId: parent.id, ids: [active.id, other.id] }))}>
          Compare with sibling
        </button>
      )}
      <div className="row" role="group" aria-label="Position view">
        {tabs.map(([key, label]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => dispatch(actions.tab(key))}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'lines' ? (
        <AnalysisControls />
      ) : tab === 'story' && storyEnabled ? (
        <PositionReading />
      ) : (
        <GameReview />
      )}
      {error && (
        <p role="alert">
          {error} <button onClick={() => dispatch(evaluate())}>Retry evaluation</button>
        </p>
      )}
    </>
  );
}
