"use client";

export default function ProfileCard({ profile }) {
  if (!profile) return null;

  const winRate = profile.win_rate_pct || 0;

  return (
    <div className="profile-card">
      <div className="profile-header">
        <div className="profile-info">
          <div className="profile-avatar">
            {profile.username?.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="profile-name">{profile.username}</div>
            <div className="profile-subtitle">
              {profile.total_games} games analyzed · {profile.preferred_time_control} main
            </div>
          </div>
        </div>
        <div
          className="opportunity-badge"
          style={{
            fontSize: "0.85rem",
            padding: "0.4rem 1rem",
          }}
        >
          <span className={winRate >= 55 ? "high" : winRate >= 45 ? "medium" : "low"}>
            {winRate}% Win Rate
          </span>
        </div>
      </div>

      <div className="profile-stats">
        <div className="stat-card">
          <div className="stat-value gold">{profile.total_games}</div>
          <div className="stat-label">Total Games</div>
        </div>
        <div className="stat-card">
          <div className="stat-value green">{profile.wins}</div>
          <div className="stat-label">Wins</div>
        </div>
        <div className="stat-card">
          <div className="stat-value blue">{profile.draws}</div>
          <div className="stat-label">Draws</div>
        </div>
        <div className="stat-card">
          <div className="stat-value red">{profile.losses}</div>
          <div className="stat-label">Losses</div>
        </div>
        <div className="stat-card">
          <div className="stat-value purple">{profile.peak_rating || "—"}</div>
          <div className="stat-label">Peak Rating</div>
        </div>
        <div className="stat-card">
          <div className="stat-value blue">{profile.avg_rating || "—"}</div>
          <div className="stat-label">Avg Rating</div>
        </div>
      </div>
    </div>
  );
}
