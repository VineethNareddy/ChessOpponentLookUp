"use client";

import { useState } from "react";

export default function RecommendationSection({ recommendations }) {
  const [colorFilter, setColorFilter] = useState("all");
  const [speedFilter, setSpeedFilter] = useState("all");

  if (!recommendations || recommendations.length === 0) {
    return (
      <div className="section">
        <div className="section-header">
          <h2 className="section-title">
            <span className="icon">🎯</span> Opening Recommendations
          </h2>
        </div>
        <div className="empty-state" style={{ padding: "2rem" }}>
          <h3>Not enough data for recommendations</h3>
          <p>The opponent needs more games with varied openings.</p>
        </div>
      </div>
    );
  }

  const speeds = [...new Set(recommendations.map((r) => r.speed))];

  const filtered = recommendations.filter((r) => {
    if (colorFilter !== "all" && r.recommended_color !== colorFilter) return false;
    if (speedFilter !== "all" && r.speed !== speedFilter) return false;
    return true;
  });

  // Only show top 6 per view
  const topRecs = filtered.slice(0, 6);

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">🎯</span> Opening Recommendations
        </h2>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          {/* Color filter */}
          <div className="tabs">
            {["all", "white", "black"].map((c) => (
              <button
                key={c}
                className={`tab ${colorFilter === c ? "active" : ""}`}
                onClick={() => setColorFilter(c)}
              >
                {c === "all" ? "Both" : c === "white" ? "♔ White" : "♚ Black"}
              </button>
            ))}
          </div>
          {/* Speed filter */}
          {speeds.length > 1 && (
            <div className="tabs">
              <button
                className={`tab ${speedFilter === "all" ? "active" : ""}`}
                onClick={() => setSpeedFilter("all")}
              >
                All
              </button>
              {speeds.map((s) => (
                <button
                  key={s}
                  className={`tab ${speedFilter === s ? "active" : ""}`}
                  onClick={() => setSpeedFilter(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rec-grid">
        {topRecs.map((rec, i) => (
          <RecommendationCard key={`${rec.opening_eco}-${rec.recommended_color}-${rec.speed}-${i}`} rec={rec} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="empty-state" style={{ padding: "2rem" }}>
          <p>No recommendations match the current filters.</p>
        </div>
      )}
    </div>
  );
}

function RecommendationCard({ rec }) {
  const opportunityLevel =
    rec.opportunity_score >= 65 ? "high" : rec.opportunity_score >= 45 ? "medium" : "low";

  const gameLinks = (rec.game_ids || []).slice(0, 5);

  return (
    <div className={`rec-card ${rec.recommended_color === "white" ? "white-rec" : "black-rec"}`}>
      <div className="rec-card-header">
        <div>
          <div className="rec-opening-name">
            <span
              className={`color-indicator ${rec.recommended_color}`}
            ></span>
            {rec.opening_name || rec.opening_eco}
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
            Play as {rec.recommended_color} · {rec.speed}
          </div>
        </div>
        <span className="rec-eco">{rec.opening_eco}</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
        <span className={`opportunity-badge ${opportunityLevel}`}>
          ↑ {rec.opportunity_score}% opportunity
        </span>
        <div className="confidence-tag">
          <span className={`dot ${rec.confidence}`}></span>
          {rec.confidence} confidence
        </div>
      </div>

      <div className="rec-stats">
        <div className="rec-stat">
          <div className="rec-stat-value" style={{ color: "var(--accent-red)" }}>
            {rec.opponent_win_rate}%
          </div>
          <div className="rec-stat-label">Their Win Rate</div>
        </div>
        <div className="rec-stat">
          <div className="rec-stat-value" style={{ color: "var(--text-primary)" }}>
            {rec.games_played}
          </div>
          <div className="rec-stat-label">Games Played</div>
        </div>
        <div className="rec-stat">
          <div className="rec-stat-value" style={{ color: "var(--accent-green)" }}>
            {rec.opponent_losses}
          </div>
          <div className="rec-stat-label">Their Losses</div>
        </div>
      </div>

      {/* Win/Draw/Loss bar */}
      <div style={{ marginTop: "1rem" }}>
        <div className="opening-bar">
          <div
            className="segment wins"
            style={{ width: `${((rec.opponent_wins || 0) / rec.games_played) * 100}%` }}
          >
            {rec.opponent_wins > 0 ? `W${rec.opponent_wins}` : ""}
          </div>
          <div
            className="segment draws"
            style={{ width: `${((rec.draws || 0) / rec.games_played) * 100}%` }}
          >
            {rec.draws > 0 ? `D${rec.draws}` : ""}
          </div>
          <div
            className="segment losses"
            style={{ width: `${((rec.opponent_losses || 0) / rec.games_played) * 100}%` }}
          >
            {rec.opponent_losses > 0 ? `L${rec.opponent_losses}` : ""}
          </div>
        </div>
      </div>

      {/* Lichess game links */}
      {gameLinks.length > 0 && (
        <div className="rec-game-links">
          <span className="rec-game-links-label">Study games:</span>
          {gameLinks.map((gid) => (
            <a
              key={gid}
              href={`https://lichess.org/${gid}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rec-game-link"
              title={`View game ${gid} on Lichess`}
            >
              {gid}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

