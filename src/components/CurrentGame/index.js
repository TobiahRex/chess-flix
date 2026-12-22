import { useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Chess } from 'chess.js';
import { actions, currentFen, evaluate, movePiece } from '../../application/state';
import { formatScore, moveLabel } from '../../domain/study';
import { turningPoint } from '../../domain/turningPoint';
import { isExampleMoment } from '../../domain/example';
import { activeNode } from '../../application/positionTree';
import PositionTree, { positionLabel } from './PositionTree';
import StudyBoard from '../StudyBoard';
import EvalGraph from '../EvalGraph';
import AnalysisControls from '../AnalysisControls';
import MoveList from './MoveList';
import PositionReading from './PositionReading';
import MoveStory from './MoveStory';
import Playback from './Playback';

function gameTitle(study) {
  const { White, Black, WhiteElo, BlackElo, Event } = study.headers;
  if (White && Black && White !== '?' && Black !== '?') {
    const player = (name, rating) => (rating && rating !== '?' ? name + ' (' + rating + ')' : name);
    return player(White, WhiteElo) + ' vs. ' + player(Black, BlackElo);
  }
  return Event && Event !== '?' ? Event : study.history.length ? 'Game study' : 'New position';
}

export default function CurrentGame() {
  const dispatch = useDispatch();
  const { study, revision, clock, evaluation, orientation, promotion } = useSelector(
    (s) => s.review,
  );
  const tab = useSelector((s) => s.tab);
  const showPath = useSelector((s) => s.showPath);
  const fen = useSelector(currentFen);
  const { history } = study;
  const { ply } = clock;
  const move = history[ply - 1];
  const score = ply ? evaluation.scores[ply - 1] : evaluation.start;
  const before = ply > 1 ? evaluation.scores[ply - 2] : evaluation.start;
  const path = evaluation.stories[ply - 1]?.reply?.[0] || (isExampleMoment(study, ply) ? 'd8h4' : null);
  const arrows = useMemo(
    () => (showPath && path ? [[path.slice(0, 2), path.slice(2, 4)]] : []),
    [path, showPath],
  );
  const highlights = useMemo(
    () =>
      move
        ? { [move.from]: { backgroundColor: '#dbc477' }, [move.to]: { backgroundColor: '#e7cc78' } }
        : {},
    [move],
  );
  const turn = useMemo(
    () => (evaluation.pending || evaluation.error ? null : turningPoint(history, evaluation)),
    [history, evaluation],
  );
  const game = useSelector((s) => s.tree.nodes[0]?.study) || study;
  const parent = useSelector((s) => s.tree.nodes[activeNode(s)?.parent]);

  const result = { '1-0': 'White wins', '0-1': 'Black wins', '1/2-1/2': 'Draw' }[game.headers.Result];
  const side = fen.split(' ')[1] === 'w' ? 'White' : 'Black';
  const drop = useCallback(
    (from, to) => {
      const legal = new Chess(fen).moves({ square: from, verbose: true }).find((m) => m.to === to);
      if (!legal) return false;
      dispatch(legal.promotion ? actions.promotion({ from, to }) : movePiece({ from, to }));
      return !legal.promotion;
    },
    [dispatch, fen],
  );
  const seek = (next) => dispatch(actions.seek({ ply: next }));
  return (
    <section className="current-game" aria-labelledby="study-title">
      <div className="study-heading">
        <h1 id="study-title">{gameTitle(game)}</h1>
        <p>
          {game.history.length} half-moves{result && ' · ' + result}
        </p>
      </div>
      <div className="workspace">
        <section className="board-column" aria-label="Study board">
          <div className="board-heading">
            <strong>
              <i className={side.toLowerCase()} />
              {score?.type === 'mate' && score.value === 0
                ? 'Checkmate · ' + formatScore(score)
                : side + ' to move'}
            </strong>
            <button
              className="text-button"
              aria-label="Flip board"
              onClick={() => dispatch(actions.flip())}
            >
              ⇅ Flip board
            </button>
          </div>
          <StudyBoard
            key={revision}
            id="review"
            position={fen}
            boardOrientation={orientation}
            onPieceDrop={drop}
            animationDuration={clock.playing ? 200 : 0}
            customArrows={arrows}
            customArrowColor="rgba(143,76,37,0.82)"
            customSquareStyles={highlights}
          />
          {promotion && (
            <div className="promotion" role="group" aria-label="Choose promotion piece">
              {Object.entries({ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }).map(
                ([piece, name]) => (
                  <button
                    key={piece}
                    onClick={() => dispatch(movePiece({ ...promotion, promotion: piece }))}
                  >
                    {name}
                  </button>
                ),
              )}
              <button onClick={() => dispatch(actions.promotion(null))}>Cancel</button>
            </div>
          )}
          <Playback clock={clock} history={history} />
          <PositionTree />
        </section>
        <aside className="inspector" aria-label="Position details">
          {parent && (
            <button className="back-to-game" onClick={() => dispatch(actions.returned())}>
              ↩ Return to {positionLabel(parent)} · #{parent.id + 1}
            </button>
          )}
          <div className="view-switch" role="group" aria-label="Position view">
            <button aria-pressed={tab === 'review'} onClick={() => dispatch(actions.tab('review'))}>
              {parent ? 'Line review' : 'Game review'}
            </button>
            <button aria-pressed={tab === 'story'} onClick={() => dispatch(actions.tab('story'))}>
              Position story
            </button>
            <button aria-pressed={tab === 'lines'} onClick={() => dispatch(actions.tab('lines'))}>
              Engine lines
            </button>
          </div>
          {tab === 'lines' ? (
            <AnalysisControls />
          ) : tab === 'story' ? (
            <PositionReading />
          ) : (
            <>
              <MoveStory turn={turn} path={path} />
              <section className="scoresheet">
                <div className="section-heading">
                  <h3>Move list</h3>
                  <small>{parent ? 'Explored line' : 'Played in the game'}</small>
                </div>
                <MoveList history={history} ply={ply} />
              </section>
              <section className="evaluation-banner">
                <div className="section-heading">
                  <h3>Evaluation</h3>
                  <strong aria-live="polite">
                    {score ? formatScore(score) : evaluation.pending ? '…' : '—'}
                  </strong>
                </div>
                <EvalGraph scores={evaluation.scores} history={history} ply={ply} onSeek={seek} />
                <div className="evaluation-caption">
                  <small>
                    White’s perspective
                    {ply > 0 && before && score
                      ? ' · ' + formatScore(before) + ' → ' + formatScore(score)
                      : ''}
                  </small>
                  {turn && turn.ply !== ply && (
                    <button className="text-button" onClick={() => seek(turn.ply)}>
                      Turning point · {moveLabel(history[turn.ply - 1])}
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
          {evaluation.error && (
            <p className="form-error" role="alert">
              {evaluation.error} <button onClick={() => dispatch(evaluate())}>Retry evaluation</button>
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
