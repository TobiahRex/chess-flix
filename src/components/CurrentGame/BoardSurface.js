import { useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Chess } from 'chess.js';
import { actions, movePiece } from '../../application/state';
import { formatScore, positionAt } from '../../domain/study';
import { replyPath } from '../../domain/example';
import StudyBoard from '../StudyBoard';
import { displayedPly, displayedStudy } from '../../application/layers';
import { PositionActions } from './LayerControls';

function PromotionPicker({ promotion }) {
  const dispatch = useDispatch();
  return (
    <div className="row" role="group" aria-label="Choose promotion piece">
      {Object.entries({ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }).map(([piece, name]) => (
        <button key={piece} onClick={() => dispatch(movePiece({ ...promotion, promotion: piece }))}>
          {name}
        </button>
      ))}
      <button onClick={() => dispatch(actions.promotion(null))}>Cancel</button>
    </div>
  );
}

export default function BoardSurface() {
  const dispatch = useDispatch();
  const review = useSelector((s) => s.review);
  const decision = useSelector((s) => s.decision);
  const showPath = useSelector((s) => s.showPath);
  const study = useSelector(displayedStudy);
  const ply = useSelector(displayedPly);
  const fen = positionAt(study, ply);
  const move = study.history[ply - 1];
  const score = decision ? null : ply ? review.evaluation.scores[ply - 1] : review.evaluation.start;
  const path = !decision && showPath && replyPath(study, ply, review.evaluation);
  const arrows = useMemo(() => (path ? [[path.slice(0, 2), path.slice(2, 4)]] : []), [path]);
  const highlights = useMemo(
    () =>
      move
        ? {
            [move.from]: { backgroundColor: '#dbce8c' },
            [move.to]: { backgroundColor: '#dbce8c' },
          }
        : {},
    [move],
  );
  const drop = useCallback(
    (from, to) => {
      const legal = new Chess(fen).moves({ square: from, verbose: true }).find((m) => m.to === to);
      if (!legal) return false;
      dispatch(legal.promotion ? actions.promotion({ from, to }) : movePiece({ from, to }));
      return !legal.promotion;
    },
    [dispatch, fen],
  );
  const side = fen.split(' ')[1] === 'w' ? 'White' : 'Black';
  const mate = move?.san.endsWith('#') || (score?.type === 'mate' && score.value === 0);
  return (
    <>
      <div className="row">
        <strong>
          {mate
            ? 'Checkmate · ' +
              (score ? formatScore(score) : side === 'White' ? 'Black wins' : 'White wins')
            : side + ' to move'}
        </strong>
        <button onClick={() => dispatch(actions.flip())}>Flip board</button>
        <PositionActions />
      </div>
      <StudyBoard
        key={review.revision}
        id="review"
        position={fen}
        boardOrientation={review.orientation}
        arePiecesDraggable={!decision}
        onPieceDrop={drop}
        customArrows={arrows}
        customSquareStyles={highlights}
        animationDuration={review.clock.playing ? 200 : 0}
      />
      {review.promotion && <PromotionPicker promotion={review.promotion} />}
    </>
  );
}
