import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { getArchives, getGames } from '../../services/getChessData';

const formatArchiveMonth = (link) => {
  const [year, month] = link.split('/').slice(-2).map(Number);
  if (!year || !month) return link;
  return new Date(year, month - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

const ChessData = ({ setCurrentGame }) => {
  const [archives, setArchives] = useState([]);
  const [archiveLink, setArchiveLink] = useState('');
  const [fetchingArchives, setFetchingArchives] = useState(true);
  const [fetchingGames, setFetchingGames] = useState(false);
  const [games, setGames] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getArchives()
      .then((links) => {
        if (active) setArchives(Array.isArray(links) ? [...links].reverse() : []);
      })
      .catch(() => {
        if (active) setError('Chess.com archives could not be loaded right now.');
      })
      .finally(() => {
        if (active) setFetchingArchives(false);
      });
    return () => { active = false; };
  }, []);

  const selectedMonth = useMemo(() => archives.find((link) => link === archiveLink), [archiveLink, archives]);

  const handleGetGames = async () => {
    if (!selectedMonth) return;
    setFetchingGames(true);
    setError('');
    try {
      const monthGames = await getGames(selectedMonth);
      setGames(Array.isArray(monthGames) ? monthGames : []);
      if (!monthGames?.length) setError('No games found for this month. Choose another archive month.');
    } catch (requestError) {
      setError('Could not load games from this month. Please try again.');
    } finally {
      setFetchingGames(false);
    }
  };

  const handleStudyGame = (pgn) => {
    try {
      const chess = new Chess();
      chess.loadPgn(pgn);
      setCurrentGame(chess, 'pgn');
      document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      setError('This archived game could not be opened.');
    }
  };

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
          onChange={(event) => { setArchiveLink(event.target.value); setGames([]); setError(''); }}
          disabled={fetchingArchives || !archives.length}
        >
          <option value="">{fetchingArchives ? 'Loading archive…' : 'Select a month'}</option>
          {archives.map((link) => <option key={link} value={link}>{formatArchiveMonth(link)}</option>)}
        </select>
        <button className="secondary-button" type="button" onClick={handleGetGames} disabled={!archiveLink || fetchingGames}>
          {fetchingGames ? 'Loading games…' : 'Show games'} <span aria-hidden="true">→</span>
        </button>
      </div>

      {error && <p className="archive-message" role="status">{error}</p>}
      {!error && games.length === 0 && !fetchingGames && (
        <div className="archive-empty">Choose a month to bring one of your games into the review board.</div>
      )}
      {games.length > 0 && (
        <div className="archive-results">
          <div className="archive-results-heading"><strong>{formatArchiveMonth(archiveLink)}</strong><span>{games.length} games</span></div>
          <div className="archive-game-list">
            {games.map((game, index) => (
              <article className="archive-game-card" key={`${game.url}-${index}`}>
                <div className="archive-matchup">
                  <div className="archive-player">
                    <img src={game.white.avatar} alt="" loading="lazy" />
                    <span><strong>{game.white.username}</strong><small>{game.white.rating || '—'}</small></span>
                  </div>
                  <span className="versus">vs</span>
                  <div className="archive-player">
                    <img src={game.black.avatar} alt="" loading="lazy" />
                    <span><strong>{game.black.username}</strong><small>{game.black.rating || '—'}</small></span>
                  </div>
                </div>
                <div className="archive-game-meta">
                  <span className={`result-tag result-${String(game.result || '').toLowerCase()}`}>{game.result || 'Game'}</span>
                  <span>{game.time_class || 'Chess'} · {game.time_control || '—'}</span>
                  <span>{game.end_time || ''}</span>
                </div>
                <div className="archive-game-actions">
                  <button className="primary-button" type="button" onClick={() => handleStudyGame(game.pgn)}>Study this game</button>
                  <a href={game.url} target="_blank" rel="noreferrer">Chess.com ↗</a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChessData;
