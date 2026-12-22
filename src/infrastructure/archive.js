import { request } from './api';

function timeControl(value) {
  const clock = /^(\d+)(?:\+(\d+))?$/.exec(value);
  if (clock) return `${Number(clock[1]) / 60} min${clock[2] ? ` + ${clock[2]} sec` : ''}`;
  const daily = /^1\/(\d+)$/.exec(value);
  return daily ? `${Number(daily[1]) / 86400} days / move` : value;
}

export async function getArchives(signal) {
  const { archives } = await request('/archive', { signal });
  return archives.map((url) => new URL(url).pathname.split('/').slice(-2).join('/')).reverse();
}

export async function getGames(month, signal) {
  const { games } = await request(`/archive/${month}`, { signal });
  return games.filter((game) => game.rules === 'chess' && game.pgn).map((game) => {
    const mine = game.white.username.toLowerCase() === 'tobiahsrex' ? game.white : game.black;
    const winner = game.white.result === 'win' || game.black.result === 'win';
    return {
      ...game,
      result: mine.result === 'win' ? 'win' : winner ? 'loss' : 'draw',
      time_control: timeControl(game.time_control),
      end_time: game.end_time && new Date(game.end_time * 1000).toLocaleString(),
    };
  });
}
