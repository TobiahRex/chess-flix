import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { actions, loadGames, loadMonths, PAGE_SIZE, studyArchive, visibleGames } from '../../application/state';
import Player from './Player';

const formatArchiveMonth = (link) => {
  const [year, month] = link.split('/').slice(-2).map(Number);
  if (!year || !month) return link;
  return new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

export default function ChessData() {
  const dispatch = useDispatch();
  const archive = useSelector((state) => state.archive);
  const { months: archives, month: archiveLink, loadingMonths: fetchingArchives, loadingGames: fetchingGames, games, error, page, avatars } = archive;
  const pageCount = Math.ceil(games.length / PAGE_SIZE);

  return (
    <div className="archive-content">
      <div className="archive-intro">
        <div>
          <div className="section-kicker">PICK UP WHERE YOU LEFT OFF</div>
          <h2 id="archive-title">Your Chess.com archive</h2>
          <p>Open one of your games and find the turn that mattered.</p>
        </div>
        <span className="archive-badge"><span className="live-dot" /> TOBIAHSREX</span>
      </div>

      <div className="archive-controls">
        <label htmlFor="year-select">Choose an archive month</label>
        <select
          id="year-select"
          value={archiveLink}
          onChange={(event) => dispatch(actions.month(event.target.value))}
          disabled={fetchingArchives || !archives.length}
        >
          <option value="">{fetchingArchives ? 'Loading archive…' : 'Select a month'}</option>
          {archives.map((link) => <option key={link} value={link}>{formatArchiveMonth(link)}</option>)}
        </select>
        <button className="secondary-button" type="button" onClick={() => dispatch(loadGames())} disabled={!archiveLink || fetchingGames}>
          {fetchingGames ? 'Loading games…' : 'Show games'} <span aria-hidden="true">→</span>
        </button>
      </div>

      {error && <p className="archive-message" role="status">{error} {!archives.length && <button className="quiet-button" onClick={() => dispatch(loadMonths())}>Retry archive</button>}</p>}
      {!error && games.length === 0 && !fetchingGames && (
        <div className="archive-empty">Choose a month to bring one of your games into the review board.</div>
      )}
      {games.length > 0 && (
        <div className="archive-results">
          <div className="archive-results-heading"><strong>{formatArchiveMonth(archiveLink)}</strong><span>{games.length} games</span></div>
          <div className="archive-game-list">
            {visibleGames(archive).map((game, index) => (
              <article className="archive-game-card" key={`${game.url}-${index}`}>
                <div className="archive-matchup">
                  <Player player={game.white} color="white" avatar={avatars[game.white.username]} />
                  <span className="versus">vs</span>
                  <Player player={game.black} color="black" avatar={avatars[game.black.username]} />
                </div>
                <div className="archive-game-meta">
                  <span className={`result-tag result-${String(game.result || '').toLowerCase()}`}>{game.result || 'Game'}</span>
                  <span>{game.time_class || 'Chess'} · {game.time_control || '—'}</span>
                  <span>{game.end_time || ''}</span>
                </div>
                <div className="archive-game-actions">
                  <button className="primary-button" type="button" onClick={() => dispatch(studyArchive(game.pgn))}>Study this game</button>
                  <a href={game.url} target="_blank" rel="noreferrer">Chess.com ↗</a>
                </div>
              </article>
            ))}
          </div>
          {pageCount > 1 && <nav aria-label="Archive pages" className="archive-controls">
            <button className="quiet-button" disabled={!page} onClick={() => dispatch(actions.page(page - 1))}>Previous page</button>
            <span>{page + 1} / {pageCount}</span>
            <button className="quiet-button" disabled={page + 1 >= pageCount} onClick={() => dispatch(actions.page(page + 1))}>Next page</button>
          </nav>}
        </div>
      )}
    </div>
  );
}
