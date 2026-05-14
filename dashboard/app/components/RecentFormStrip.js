"use client";

export default function RecentFormStrip({ formStrip }) {
  if (!formStrip || formStrip.length === 0) return null;

  const resultColors = {
    win: "var(--accent-green)",
    loss: "var(--accent-red)",
    draw: "var(--text-muted)",
  };

  const resultLabels = {
    win: "W",
    loss: "L",
    draw: "D",
  };

  // Calculate streak
  let currentStreak = { type: formStrip[0]?.result, count: 0 };
  for (const g of formStrip) {
    if (g.result === currentStreak.type) {
      currentStreak.count++;
    } else {
      break;
    }
  }

  const streakLabel =
    currentStreak.count >= 3
      ? `${currentStreak.count}-game ${currentStreak.type} streak`
      : null;

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">🔥</span> Recent Form
        </h2>
        {streakLabel && (
          <span
            className={`opportunity-badge ${currentStreak.type === "win" ? "high" : currentStreak.type === "loss" ? "low" : "medium"}`}
          >
            {streakLabel}
          </span>
        )}
      </div>

      <div className="form-strip-container">
        <div className="form-strip">
          {formStrip.map((g, i) => (
            <div
              key={g.game_id || i}
              className="form-dot"
              style={{
                backgroundColor: resultColors[g.result],
              }}
              title={`${g.result.toUpperCase()} — ${g.opening_eco || "?"} — ${g.speed}`}
            >
              <span className="form-dot-label">{resultLabels[g.result]}</span>
            </div>
          ))}
        </div>
        <div className="form-strip-legend">
          <span className="form-legend-item">
            <span className="form-legend-dot" style={{ backgroundColor: "var(--accent-green)" }}></span>
            Win
          </span>
          <span className="form-legend-item">
            <span className="form-legend-dot" style={{ backgroundColor: "var(--text-muted)" }}></span>
            Draw
          </span>
          <span className="form-legend-item">
            <span className="form-legend-dot" style={{ backgroundColor: "var(--accent-red)" }}></span>
            Loss
          </span>
          <span className="form-legend-item" style={{ marginLeft: "auto", color: "var(--text-muted)" }}>
            ← Most recent
          </span>
        </div>
      </div>
    </div>
  );
}
