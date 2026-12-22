// Prefer a newly allowed or missed forced mate. Otherwise require a one-pawn
// deterioration from the mover's perspective to highlight a turning point.
export function turningPoint(history, evaluation) {
  let best = null;
  evaluation.scores.forEach((after, index) => {
    const before = index ? evaluation.scores[index - 1] : evaluation.start;
    if (!before || !history[index]) return;
    const white = history[index].color === 'w';
    const mover = white ? 'white' : 'black';
    let priority = 0;
    if (after.type === 'mate' && after.winner !== mover &&
        !(before.type === 'mate' && before.winner === after.winner)) {
      priority = 2;
    } else if (before.type === 'mate' && before.winner === mover &&
        !(after.type === 'mate' && after.winner === mover)) {
      priority = 1;
    }
    const loss = before.type === 'cp' && after.type === 'cp' ? (before.value - after.value) * (white ? 1 : -1) : 0;
    if (!priority && loss < 100) return;
    if (!best || priority > best.priority || (priority === best.priority && loss > best.loss)) {
      best = { ply: index + 1, priority, loss };
    }
  });
  return best;
}
