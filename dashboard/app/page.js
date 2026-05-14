"use client";

import { useState, useCallback } from "react";
import ProfileCard from "./components/ProfileCard";
import RecommendationSection from "./components/RecommendationSection";
import OpeningBreakdown from "./components/OpeningBreakdown";
import RecentGames from "./components/RecentGames";
import PerformanceChart from "./components/PerformanceChart";
import FilterPanel, { DEFAULT_FILTERS } from "./components/FilterPanel";
import RecentFormStrip from "./components/RecentFormStrip";
import WinRateMatrix from "./components/WinRateMatrix";

export default function Home() {
  const [username, setUsername] = useState("");
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const runAnalysis = useCallback(
    async (searchUsername, activeFilters) => {
      const target = searchUsername || username;
      if (!target.trim()) return;

      setLoading(true);
      setError(null);
      setData(null);
      setStatusMsg(`Fetching & analyzing games for "${target.trim()}" from Lichess...`);

      try {
        const params = new URLSearchParams({
          username: target.trim(),
          color: activeFilters.color,
          minGamesPerOpening: activeFilters.minGamesPerOpening,
          timeRange: activeFilters.timeRange,
          timeControl: activeFilters.timeControl,
          ratedOnly: activeFilters.ratedOnly,
          minGameLength: activeFilters.minGameLength,
          excludeTimeForfeits: activeFilters.excludeTimeForfeits,
          excludeDraws: activeFilters.excludeDraws,
          minOpeningPly: activeFilters.minOpeningPly,
          ecoFamily: activeFilters.ecoFamily,
        });

        if (activeFilters.minOpponentRating) {
          params.set("minOpponentRating", activeFilters.minOpponentRating);
        }
        if (activeFilters.maxOpponentRating) {
          params.set("maxOpponentRating", activeFilters.maxOpponentRating);
        }

        const res = await fetch(`/api/analyze?${params.toString()}`);
        const result = await res.json();

        if (!res.ok) {
          throw new Error(result.error || "Analysis failed");
        }

        setData(result);
        const cacheLabel =
          result.meta?.cacheStatus === "fresh"
            ? "from cache"
            : result.meta?.cacheStatus === "stale"
              ? "updated from Lichess"
              : "fetched from Lichess";
        setStatusMsg(
          `Analyzed ${result.meta?.gamesAnalyzed || 0} games (${result.meta?.gamesAfterFilters || 0} after filters) · ${cacheLabel}`
        );
      } catch (err) {
        setError(err.message);
        setStatusMsg(null);
      } finally {
        setLoading(false);
      }
    },
    [username]
  );

  function handleSearch(e) {
    e.preventDefault();
    runAnalysis(username, filters);
  }

  function handleFilterApply() {
    if (username.trim()) {
      runAnalysis(username, filters);
    }
  }

  return (
    <div className="app-container">
      {/* Header */}
      <header className="header">
        <div className="header-logo">
          <span className="icon">♔</span>
          <h1>Chess Opponent Scout</h1>
        </div>
        <p>
          Analyze your opponent&apos;s weaknesses. Find the optimal opening.
        </p>
        <div className="pipeline-badge">
          <span className="dot"></span>
          Lichess API → Smart Cache → Analytics Engine → Dashboard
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

      {/* Filters — shown once a valid username is loaded */}
      {data && (
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          onApply={handleFilterApply}
          loading={loading}
        />
      )}

      {/* Status bar */}
      {statusMsg && (
        <div className={`status-bar ${loading ? "loading" : "success"}`}>
          {loading && <div className="spinner"></div>}
          {!loading && <span>✓</span>}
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

          <RecentFormStrip formStrip={data.formStrip} />

          <RecommendationSection recommendations={data.recommendations} />

          <div className="two-col">
            <WinRateMatrix matrix={data.winRateMatrix} />
            <OpeningBreakdown openings={data.openings} />
          </div>

          <PerformanceChart timeSeries={data.timeSeries} />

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
