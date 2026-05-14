"use client";

export default function RecentGames({ games, targetUser }) {
  if (!games || games.length === 0) {
    return (
      <div className="section">
        <div className="section-header">
          <h2 className="section-title">
            <span className="icon">🕐</span> Recent Games
          </h2>
        </div>
        <div className="data-table-wrapper">
          <div className="empty-state" style={{ padding: "2rem" }}>
            <p>No recent games found.</p>
          </div>
        </div>
      </div>
    );
  }

  function formatDate(dateStr) {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getResult(game) {
    const score = parseFloat(game.player_score);
    if (score === 1.0) return { text: "Win", className: "result-win" };
    if (score === 0.0) return { text: "Loss", className: "result-loss" };
    return { text: "Draw", className: "result-draw" };
  }

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">🕐</span> Recent Games
        </h2>
      </div>

      <div className="data-table-wrapper">
        <table className="data-table" id="recent-games-table">
          <thead>
            <tr>
              <th>Result</th>
              <th>Color</th>
              <th>Opening</th>
              <th>Opponent</th>
              <th>Rating</th>
              <th>Speed</th>
              <th>Moves</th>
              <th>Date</th>
              <th>Link</th>
            </tr>
          </thead>
          <tbody>
            {games.map((game, i) => {
              const result = getResult(game);
              const isWhite = game.player_color === "white";
              const opponent = isWhite
                ? game.black_username
                : game.white_username;
              const oppRating = isWhite
                ? game.black_rating
                : game.white_rating;

              return (
                <tr key={game.game_id || i}>
                  <td>
                    <span className={result.className}>{result.text}</span>
                  </td>
                  <td>
                    <span
                      className={`color-indicator ${game.player_color}`}
                    ></span>
                    {game.player_color}
                  </td>
                  <td style={{ maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <span style={{ color: "var(--accent-blue)", fontFamily: "'JetBrains Mono', monospace", fontSize: "0.75rem", marginRight: "0.35rem" }}>
                      {game.opening_eco}
                    </span>
                    {game.opening_name || "—"}
                  </td>
                  <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                    {opponent}
                  </td>
                  <td>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.82rem" }}>
                      {oppRating || "—"}
                    </span>
                  </td>
                  <td>{game.speed}</td>
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.82rem" }}>
                    {game.total_plies ? Math.ceil(game.total_plies / 2) : "—"}
                  </td>
                  <td style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    {formatDate(game.played_at)}
                  </td>
                  <td>
                    {game.game_id ? (
                      <a
                        href={`https://lichess.org/${game.game_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lichess-link"
                        title="View on Lichess"
                      >
                        ↗
                      </a>
                    ) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
