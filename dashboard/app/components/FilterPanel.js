"use client";

const TIME_RANGE_OPTIONS = [
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
  { label: "180 days", value: 180 },
  { label: "1 year", value: 365 },
  { label: "All time", value: 0 },
];

const TIME_CONTROL_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Bullet", value: "bullet" },
  { label: "Blitz", value: "blitz" },
  { label: "Rapid", value: "rapid" },
  { label: "Classical", value: "classical" },
];

const COLOR_OPTIONS = [
  { label: "Both", value: "both" },
  { label: "♔ As White", value: "white" },
  { label: "♚ As Black", value: "black" },
];

export const DEFAULT_FILTERS = {
  color: "both",
  minGamesPerOpening: 10,
  timeRange: 90,
  timeControl: "all",
  ratedOnly: true,
  minOpponentRating: "",
  maxOpponentRating: "",
  minGameLength: 10,
  excludeTimeForfeits: true,
  excludeDraws: false,
  minOpeningPly: 6,
  ecoFamily: "all",
};

export default function FilterPanel({ filters, onChange, onApply, loading }) {
  function handleChange(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="filter-panel">
      <div className="filter-panel-header">
        <div className="filter-panel-title">
          <span className="icon">⚙</span>
          <span>Analysis Filters</span>
        </div>
      </div>

      {/* Quick filters */}
      <div className="filter-quick">
        <div className="filter-group-inline">
          <label className="filter-label">Prep Color</label>
          <div className="tabs">
            {COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`tab ${filters.color === opt.value ? "active" : ""}`}
                onClick={() => handleChange("color", opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group-inline">
          <label className="filter-label">Time Control</label>
          <div className="tabs">
            {TIME_CONTROL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`tab ${filters.timeControl === opt.value ? "active" : ""}`}
                onClick={() => handleChange("timeControl", opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group-inline">
          <label className="filter-label">Time Range</label>
          <div className="tabs">
            {TIME_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className={`tab ${filters.timeRange === opt.value ? "active" : ""}`}
                onClick={() => handleChange("timeRange", opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Advanced filters — always visible */}
      <div className="filter-advanced">
        <div className="filter-grid">
          <div className="filter-group">
            <label className="filter-label">Min Games / Opening</label>
            <input
              type="number"
              className="filter-input"
              value={filters.minGamesPerOpening}
              onChange={(e) => handleChange("minGamesPerOpening", parseInt(e.target.value) || 1)}
              min="1"
              max="100"
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Min Game Length (moves)</label>
            <input
              type="number"
              className="filter-input"
              value={filters.minGameLength}
              onChange={(e) => handleChange("minGameLength", parseInt(e.target.value) || 0)}
              min="0"
              max="100"
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Min Opponent Rating</label>
            <input
              type="number"
              className="filter-input"
              placeholder="No limit"
              value={filters.minOpponentRating}
              onChange={(e) => handleChange("minOpponentRating", e.target.value ? parseInt(e.target.value) : "")}
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Max Opponent Rating</label>
            <input
              type="number"
              className="filter-input"
              placeholder="No limit"
              value={filters.maxOpponentRating}
              onChange={(e) => handleChange("maxOpponentRating", e.target.value ? parseInt(e.target.value) : "")}
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Min Opening Ply Depth</label>
            <input
              type="number"
              className="filter-input"
              value={filters.minOpeningPly}
              onChange={(e) => handleChange("minOpeningPly", parseInt(e.target.value) || 0)}
              min="0"
              max="30"
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">ECO Family</label>
            <select
              className="filter-input"
              value={filters.ecoFamily}
              onChange={(e) => handleChange("ecoFamily", e.target.value)}
            >
              <option value="all">All Openings</option>
              <option value="A">A — Flank Openings</option>
              <option value="B">B — Semi-Open (1.e4 ...)</option>
              <option value="C">C — Open Games (1.e4 e5)</option>
              <option value="D">D — Closed/Semi-Closed (1.d4 d5)</option>
              <option value="E">E — Indian Defenses (1.d4 Nf6)</option>
            </select>
          </div>
        </div>

        <div className="filter-toggles">
          <label className="filter-toggle">
            <input
              type="checkbox"
              checked={filters.ratedOnly}
              onChange={(e) => handleChange("ratedOnly", e.target.checked)}
            />
            <span>Rated games only</span>
          </label>
          <label className="filter-toggle">
            <input
              type="checkbox"
              checked={filters.excludeTimeForfeits}
              onChange={(e) => handleChange("excludeTimeForfeits", e.target.checked)}
            />
            <span>Exclude time forfeits</span>
          </label>
          <label className="filter-toggle">
            <input
              type="checkbox"
              checked={filters.excludeDraws}
              onChange={(e) => handleChange("excludeDraws", e.target.checked)}
            />
            <span>Exclude draws</span>
          </label>
        </div>
      </div>

      <div className="filter-actions">
        <button
          className="filter-apply-btn"
          onClick={onApply}
          disabled={loading}
        >
          {loading ? "Analyzing..." : "Apply Filters & Analyze"}
        </button>
      </div>
    </div>
  );
}
