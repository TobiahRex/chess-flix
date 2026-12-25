export default function Player({ player, color, avatar }) {
  return (
    <div className="archive-player row">
      {avatar ? <img src={avatar} alt="" loading="lazy" /> :
        <span className="player-piece" aria-hidden="true">{color === 'white' ? '♙' : '♟'}</span>}
      <span><strong>{player.username}</strong><small> {player.rating || '—'}</small></span>
    </div>
  );
}
