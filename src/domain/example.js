import { Chess } from 'chess.js';
import { snapshot } from './study';

export const exampleAlternative = ['g2g3', 'd8h4', 'g3h4'];
export const examplePgn = '[Event "Fool’s mate"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
const game = new Chess();
game.loadPgn(examplePgn);
export const exampleStudy = snapshot(game, 'pgn');

export function isExampleMoment(study, ply) {
  return ply === 3 && study.history[2]?.after === exampleStudy.history[2].after;
}

export function replyPath(study, ply, evaluation) {
  return evaluation.stories[ply - 1]?.reply?.[0] || (isExampleMoment(study, ply) ? 'd8h4' : null);
}
