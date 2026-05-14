"use client";

import { useState } from "react";

export default function OpeningBreakdown({ openings }) {
  const [colorView, setColorView] = useState("all");

  if (!openings || openings.length === 0) {
    return (
      <div className="section">
        <div className="section-header">
          <h2 className="section-title">
            <span className="icon">📖</span> Opening Repertoire
          </h2>
        </div>
        <div className="chart-container">
          <div className="empty-state">
            <p>No opening data available.</p>
          </div>
        </div>
      </div>
    );
  }

  let filtered = openings;
  if (colorView !== "all") {
    filtered = openings.filter((o) => o.color === colorView);
  }

  // Sort by games played, take top 10
  const top = [...filtered]
    .sort((a, b) => b.games_played - a.games_played)
    .slice(0, 10);

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">📖</span> Opening Repertoire
        </h2>
        <div className="tabs">
          {["all", "white", "black"].map((c) => (
            <button
              key={c}
              className={`tab ${colorView === c ? "active" : ""}`}
              onClick={() => setColorView(c)}
            >
              {c === "all" ? "All" : c === "white" ? "♔ White" : "♚ Black"}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-container">
        {top.map((op, i) => {
          const total = op.games_played;
          const wPct = (op.wins / total) * 100;
          const dPct = (op.draws / total) * 100;
          const lPct = (op.losses / total) * 100;

          return (
            <div key={`${op.opening_eco}-${op.color}-${op.speed}-${i}`} className="opening-bar-container">
              <div className="opening-bar-label">
                <span className="name">
                  <span className={`color-indicator ${op.color}`}></span>
                  {op.opening_name || op.opening_eco}
                </span>
                <span className="stats">
                  {total} games · {op.win_rate_pct}% WR
                </span>
              </div>
              <div className="opening-bar">
                <div
                  className="segment wins"
                  style={{ width: `${wPct}%` }}
                  title={`${op.wins} wins`}
                >
                  {wPct > 10 ? op.wins : ""}
                </div>
                <div
                  className="segment draws"
                  style={{ width: `${dPct}%` }}
                  title={`${op.draws} draws`}
                >
                  {dPct > 10 ? op.draws : ""}
                </div>
                <div
                  className="segment losses"
                  style={{ width: `${lPct}%` }}
                  title={`${op.losses} losses`}
                >
                  {lPct > 10 ? op.losses : ""}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
