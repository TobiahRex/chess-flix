import { Chess } from 'chess.js';
import { snapshot } from './study';

export const examplePgn = '[Event "Fool’s mate"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
const game = new Chess();
game.loadPgn(examplePgn);
export const exampleStudy = snapshot(game, 'pgn');

export function isExampleMoment(study, ply) {
  return ply === 3 && study.history[2]?.after === exampleStudy.history[2].after;
}
