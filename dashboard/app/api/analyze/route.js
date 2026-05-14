import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  flattenGame,
  buildProfile,
  buildOpenings,
  buildRecommendations,
  buildRecentGames,
  buildTimeSeries,
  buildRecentFormStrip,
  buildWinRateMatrix,
  applyFilters,
} from "@/lib/analytics";

const MAX_GAMES_TO_FETCH = parseInt(process.env.MAX_GAMES_TO_FETCH || "1000");
const CACHE_TTL_HOURS = parseInt(process.env.CACHE_TTL_HOURS || "24");
const CACHE_TTL_MS = CACHE_TTL_HOURS * 60 * 60 * 1000;

/**
 * GET /api/analyze?username=X&filters=...
 *
 * On-demand opponent analysis with smart Postgres caching.
 * 1. Check cache freshness for the username
 * 2. Fetch from Lichess if cache miss or stale (incremental delta)
 * 3. Compute metrics with applied filters
 * 4. Return structured JSON
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const username = searchParams.get("username");

  if (!username) {
    return NextResponse.json(
      { error: "Missing 'username' query parameter" },
      { status: 400 }
    );
  }

  // Parse filter parameters from query string
  const filters = {
    color: searchParams.get("color") || "both",
    minGamesPerOpening: parseInt(searchParams.get("minGamesPerOpening") || "10"),
    timeRange: parseInt(searchParams.get("timeRange") || "90"),
    timeControl: searchParams.get("timeControl") || "all",
    ratedOnly: searchParams.get("ratedOnly") !== "false",
    minOpponentRating: searchParams.get("minOpponentRating")
      ? parseInt(searchParams.get("minOpponentRating"))
      : null,
    maxOpponentRating: searchParams.get("maxOpponentRating")
      ? parseInt(searchParams.get("maxOpponentRating"))
      : null,
    minGameLength: parseInt(searchParams.get("minGameLength") || "10"),
    excludeTimeForfeits: searchParams.get("excludeTimeForfeits") !== "false",
    excludeDraws: searchParams.get("excludeDraws") === "true",
    minOpeningPly: parseInt(searchParams.get("minOpeningPly") || "6"),
    ecoFamily: searchParams.get("ecoFamily") || "all",
  };

  try {
    // Step 1: Check cache
    let games = [];
    let cacheStatus = "miss";
    let dbAvailable = false;

    try {
      const cacheMeta = await query(
        "SELECT last_fetched, game_count FROM user_cache_meta WHERE username = $1",
        [username.toLowerCase()]
      );

      if (cacheMeta.rows.length > 0) {
        const { last_fetched, game_count } = cacheMeta.rows[0];
        const now = Date.now();
        const age = now - parseInt(last_fetched);

        if (age < CACHE_TTL_MS) {
          // Cache is fresh — load from DB
          cacheStatus = "fresh";
          const cachedRows = await query(
            `SELECT * FROM cached_games
             WHERE white_username = $1 OR black_username = $1
             ORDER BY created_at DESC`,
            [username.toLowerCase()]
          );
          games = cachedRows.rows.map(dbRowToGame);
        } else {
          // Cache is stale — incremental fetch
          cacheStatus = "stale";
          const sinceMs = parseInt(last_fetched) + 1;
          const newGames = await fetchFromLichess(username, MAX_GAMES_TO_FETCH, sinceMs);

          if (newGames.length > 0) {
            await cacheGames(newGames, username);
          }

          // Load all cached games
          const allRows = await query(
            `SELECT * FROM cached_games
             WHERE white_username = $1 OR black_username = $1
             ORDER BY created_at DESC`,
            [username.toLowerCase()]
          );
          games = allRows.rows.map(dbRowToGame);
        }
      }
      dbAvailable = true;
    } catch (dbErr) {
      // DB not available — fall back to direct Lichess fetch
      console.warn("Database not available, using standalone mode:", dbErr.message);
      dbAvailable = false;
    }

    // Step 2: If cache miss or DB unavailable, fetch from Lichess
    if (games.length === 0) {
      cacheStatus = "miss";
      const rawGames = await fetchFromLichess(username, MAX_GAMES_TO_FETCH);

      if (rawGames.length === 0) {
        return NextResponse.json(
          { error: `No games found for '${username}'. They may have no public games.` },
          { status: 404 }
        );
      }

      games = rawGames.map(flattenGame).filter(Boolean);

      // Try to cache if DB is available
      if (dbAvailable) {
        try {
          await cacheGames(rawGames, username);
        } catch (cacheErr) {
          console.warn("Failed to cache games:", cacheErr.message);
        }
      }
    }

    if (games.length === 0) {
      return NextResponse.json(
        { error: `Could not parse any games for '${username}'.` },
        { status: 422 }
      );
    }

    // Step 3: Apply filters and compute metrics
    const filteredGames = applyFilters(games, username, filters);
    const profile = buildProfile(filteredGames, username);
    const openings = buildOpenings(filteredGames, username);
    const recommendations = buildRecommendations(filteredGames, username, filters.minGamesPerOpening);
    const recentGames = buildRecentGames(filteredGames, username, 20);
    const timeSeries = buildTimeSeries(filteredGames, username);
    const formStrip = buildRecentFormStrip(filteredGames, username, 20);
    const winRateMatrix = buildWinRateMatrix(filteredGames, username);

    return NextResponse.json({
      profile,
      openings: openings.sort((a, b) => b.games_played - a.games_played).slice(0, 50),
      recommendations: recommendations.slice(0, 30),
      recentGames,
      timeSeries,
      formStrip,
      winRateMatrix,
      meta: {
        gamesAnalyzed: games.length,
        gamesAfterFilters: filteredGames.length,
        cacheStatus,
        dbAvailable,
        filters,
      },
    });
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: `Analysis failed: ${error.message || "Unknown error"}` },
      { status: 500 }
    );
  }
}

// ============================================================
// Helper functions
// ============================================================

async function fetchFromLichess(username, maxGames, sinceMs = null) {
  let url = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${maxGames}&opening=true&evals=true&moves=true&clocks=true&pgnInJson=true`;
  if (sinceMs) {
    url += `&since=${sinceMs}`;
  }

  const response = await fetch(url, {
    headers: { Accept: "application/x-ndjson" },
    signal: AbortSignal.timeout(120000),
  });

  if (!response.ok) {
    if (response.status === 404) return [];
    if (response.status === 429) {
      throw new Error("Rate limited by Lichess. Please wait a minute and try again.");
    }
    throw new Error(`Lichess API returned status ${response.status}`);
  }

  const text = await response.text();
  const lines = text.trim().split("\n").filter(Boolean);
  return lines.map((line) => JSON.parse(line));
}

async function cacheGames(rawGames, username) {
  let cached = 0;
  for (const game of rawGames) {
    const flat = flattenGame(game);
    if (!flat) continue;

    try {
      await query(
        `INSERT INTO cached_games (
          game_id, rated, variant, speed, perf_type, created_at, last_move_at, status,
          white_username, white_rating, white_rating_diff,
          black_username, black_rating, black_rating_diff,
          winner, opening_eco, opening_name, opening_ply,
          moves, num_moves, clock_initial, clock_increment, clock_total_time,
          analysis_json
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24
        )
        ON CONFLICT (game_id) DO UPDATE SET
          analysis_json = EXCLUDED.analysis_json,
          cached_at = NOW()`,
        [
          flat.game_id, flat.rated, flat.variant, flat.speed, flat.perf_type,
          game.createdAt, game.lastMoveAt, flat.status,
          flat.white_username, flat.white_rating, flat.white_rating_diff,
          flat.black_username, flat.black_rating, flat.black_rating_diff,
          flat.winner, flat.opening_eco, flat.opening_name, flat.opening_ply,
          flat.moves, flat.total_plies ? Math.ceil(flat.total_plies / 2) : null,
          flat.clock_initial, flat.clock_increment,
          game.clock?.totalTime || null,
          game.analysis ? JSON.stringify(game.analysis) : null,
        ]
      );
      cached++;
    } catch (err) {
      console.error(`Failed to cache game ${flat.game_id}:`, err.message);
    }
  }

  // Update cache metadata
  const now = Date.now();
  await query(
    `INSERT INTO user_cache_meta (username, last_fetched, game_count, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (username) DO UPDATE SET
       last_fetched = $2,
       game_count = user_cache_meta.game_count + $3,
       updated_at = NOW()`,
    [username.toLowerCase(), now, cached]
  );

  return cached;
}

/**
 * Convert a cached_games DB row back to the flat game format used by analytics.
 */
function dbRowToGame(row) {
  const createdAt = parseInt(row.created_at);
  const totalPlies = row.moves ? row.moves.split(" ").length : 0;

  return {
    game_id: row.game_id,
    rated: row.rated,
    variant: row.variant || "standard",
    speed: row.speed || "unknown",
    perf_type: row.perf_type,
    played_at: createdAt ? new Date(createdAt).toISOString() : null,
    ended_at: row.last_move_at ? new Date(parseInt(row.last_move_at)).toISOString() : null,
    status: row.status,
    white_username: (row.white_username || "").toLowerCase(),
    white_rating: row.white_rating,
    white_rating_diff: row.white_rating_diff,
    black_username: (row.black_username || "").toLowerCase(),
    black_rating: row.black_rating,
    black_rating_diff: row.black_rating_diff,
    winner: row.winner,
    white_score: row.winner === "white" ? 1.0 : row.winner === "black" ? 0.0 : 0.5,
    black_score: row.winner === "black" ? 1.0 : row.winner === "white" ? 0.0 : 0.5,
    opening_eco: row.opening_eco,
    opening_name: row.opening_name,
    opening_family: row.opening_name ? row.opening_name.split(":")[0].trim() : null,
    opening_ply: row.opening_ply,
    moves: row.moves || "",
    total_plies: totalPlies,
    clock_initial: row.clock_initial,
    clock_increment: row.clock_increment,
    analysis: row.analysis_json || null,
  };
}
