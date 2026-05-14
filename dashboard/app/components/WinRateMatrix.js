"use client";

import { Fragment } from "react";

export default function WinRateMatrix({ matrix }) {
  if (!matrix) return null;

  const speeds = ["bullet", "blitz", "rapid", "classical"];
  const colors = ["white", "black"];
  const speedLabels = {
    bullet: "⚡ Bullet",
    blitz: "🔥 Blitz",
    rapid: "🕐 Rapid",
    classical: "📐 Classical",
  };

  function getWinRateColor(rate, games) {
    if (games === 0) return "var(--text-muted)";
    if (rate >= 60) return "var(--accent-green)";
    if (rate >= 50) return "var(--accent-gold)";
    if (rate >= 40) return "var(--accent-orange)";
    return "var(--accent-red)";
  }

  function getWinRateBg(rate, games) {
    if (games === 0) return "transparent";
    if (rate >= 60) return "var(--accent-green-dim)";
    if (rate >= 50) return "var(--accent-gold-dim)";
    if (rate >= 40) return "rgba(251, 146, 60, 0.12)";
    return "var(--accent-red-dim)";
  }

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">🎨</span> Win Rate by Color & Time Control
        </h2>
      </div>

      <div className="chart-container" style={{ padding: "1rem" }}>
        <div className="wr-matrix">
          {/* Header row */}
          <div className="wr-matrix-cell wr-matrix-corner"></div>
          {speeds.map((speed) => (
            <div key={speed} className="wr-matrix-cell wr-matrix-header">
              {speedLabels[speed]}
            </div>
          ))}

          {/* Data rows */}
          {colors.map((color) => (
            <Fragment key={color}>
              <div className="wr-matrix-cell wr-matrix-row-label">
                <span className={`color-indicator ${color}`}></span>
                {color === "white" ? "As White" : "As Black"}
              </div>
              {speeds.map((speed) => {
                const cell = matrix[color]?.[speed] || { games: 0, win_rate: 0 };
                return (
                  <div
                    key={`${color}-${speed}`}
                    className="wr-matrix-cell wr-matrix-data"
                    style={{
                      backgroundColor: getWinRateBg(cell.win_rate, cell.games),
                    }}
                  >
                    {cell.games > 0 ? (
                      <>
                        <span
                          className="wr-matrix-rate"
                          style={{ color: getWinRateColor(cell.win_rate, cell.games) }}
                        >
                          {cell.win_rate}%
                        </span>
                        <span className="wr-matrix-games">
                          {cell.games} games
                        </span>
                        <span className="wr-matrix-record">
                          {cell.wins}W {cell.draws}D {cell.losses}L
                        </span>
                      </>
                    ) : (
                      <span className="wr-matrix-empty">—</span>
                    )}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

