"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="custom-tooltip">
      <div className="label">{label}</div>
      {payload.map((entry, i) => (
        <div key={i} className="value" style={{ color: entry.color }}>
          {entry.name}: {entry.value}
          {entry.name.includes("Rate") ? "%" : ""}
        </div>
      ))}
    </div>
  );
}

export default function PerformanceChart({ timeSeries }) {
  if (!timeSeries || timeSeries.length === 0) {
    return (
      <div className="section">
        <div className="section-header">
          <h2 className="section-title">
            <span className="icon">📈</span> Performance Over Time
          </h2>
        </div>
        <div className="chart-container">
          <div className="empty-state">
            <p>Not enough data to chart performance trends.</p>
          </div>
        </div>
      </div>
    );
  }

  const chartData = timeSeries.map((row) => ({
    month: new Date(row.month).toLocaleDateString("en-US", {
      year: "2-digit",
      month: "short",
    }),
    winRate: parseFloat(row.win_rate_pct),
    rating: parseInt(row.avg_rating),
    games: parseInt(row.games),
  }));

  return (
    <div className="section">
      <div className="section-header">
        <h2 className="section-title">
          <span className="icon">📈</span> Performance Over Time
        </h2>
      </div>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="gradWinRate" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#34d399" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradRating" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4a9eff" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#4a9eff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="winRate"
              name="Win Rate"
              stroke="#34d399"
              fill="url(#gradWinRate)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: "#34d399" }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="rating"
              name="Avg Rating"
              stroke="#4a9eff"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: "#4a9eff" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
