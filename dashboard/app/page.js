"use client";

import { useState } from "react";
import ProfileCard from "./components/ProfileCard";
import RecommendationSection from "./components/RecommendationSection";
import OpeningBreakdown from "./components/OpeningBreakdown";
import RecentGames from "./components/RecentGames";
import PerformanceChart from "./components/PerformanceChart";

export default function Home() {
  const [username, setUsername] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [error, setError] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  async function handleSearch(e) {
    e.preventDefault();
    if (!username.trim()) return;

    setLoading(true);
    setIngesting(true);
    setError(null);
    setData(null);
    setStatusMsg(`Fetching & analyzing games for "${username.trim()}" from Lichess...`);

    try {
      const res = await fetch(
        `/api/analyze?username=${encodeURIComponent(username.trim())}&maxGames=300`
      );
      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Analysis failed");
      }

      setData(result);
      setStatusMsg(null);
    } catch (err) {
      setError(err.message);
      setStatusMsg(null);
    } finally {
      setLoading(false);
      setIngesting(false);
    }
  }

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-logo">
          <span className="icon">♔</span>
          <h1>Chess Analytics Pipeline</h1>
        </div>
        <p>
          Analyze your opponent&apos;s weaknesses. Find the optimal opening.
        </p>
        <div className="pipeline-badge">
          <span className="dot"></span>
          Airflow → Lichess API → PostgreSQL → dbt → Dashboard
        </div>
      </header>

      {/* Search */}
      <section className="search-section">
        <form onSubmit={handleSearch}>
          <div className="search-container">
            <input
              id="opponent-search"
              type="text"
              placeholder="Enter Lichess username to analyze..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" disabled={loading || !username.trim()}>
              {loading ? "Analyzing..." : "Analyze Opponent"}
            </button>
          </div>
        </form>
        <p className="search-hint">
          Try: DrNykterstein, nihalsarin2004, penguingm1
        </p>
      </section>

      {/* Status bar */}
      {statusMsg && (
        <div className={`status-bar ${ingesting ? "loading" : "success"}`}>
          {ingesting && <div className="spinner"></div>}
          {!ingesting && <span>✓</span>}
          {statusMsg}
        </div>
      )}

      {error && (
        <div className="status-bar error">
          <span>✕</span> {error}
        </div>
      )}

      {/* Results */}
      {data && (
        <div className="results-container">
          <ProfileCard profile={data.profile} />

          <RecommendationSection recommendations={data.recommendations} />

          <div className="two-col">
            <PerformanceChart timeSeries={data.timeSeries} />
            <OpeningBreakdown openings={data.openings} />
          </div>

          <RecentGames
            games={data.recentGames}
            targetUser={username.toLowerCase().trim()}
          />
        </div>
      )}

      {/* Empty state */}
      {!data && !loading && !error && (
        <div className="empty-state">
          <div className="icon">♟</div>
          <h3>Search for an opponent to begin</h3>
          <p>
            We&apos;ll fetch their games from Lichess, analyze their openings,
            and recommend the best strategy against them.
          </p>
        </div>
      )}
    </div>
  );
}
