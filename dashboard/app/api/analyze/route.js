import { NextResponse } from "next/server";
import {
  flattenGame,
  buildProfile,
  buildOpenings,
  buildRecommendations,
  buildRecentGames,
  buildTimeSeries,
} from "@/lib/analytics";

/**
 * GET /api/analyze?username=X&maxGames=300
 * 
 * Fetches games from Lichess and computes all analytics in-memory.
 * If PostgreSQL is available, also tries to use it — but works fully
 * standalone without any database.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const username = searchParams.get("username");
  const maxGames = parseInt(searchParams.get("maxGames") || "300");

  if (!username) {
    return NextResponse.json(
      { error: "Missing 'username' query parameter" },
      { status: 400 }
    );
  }

  try {
    // 1. Fetch games from Lichess API
    const lichessUrl = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${maxGames}&opening=true&evals=true&moves=true&clocks=true&pgnInJson=true`;

    const response = await fetch(lichessUrl, {
      headers: { Accept: "application/x-ndjson" },
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { error: `Lichess user '${username}' not found.` },
          { status: 404 }
        );
      }
      if (response.status === 429) {
        return NextResponse.json(
          { error: "Rate limited by Lichess. Please wait a minute and try again." },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: `Lichess API returned status ${response.status}` },
        { status: 502 }
      );
    }

    const text = await response.text();
    const lines = text.trim().split("\n").filter(Boolean);

    if (lines.length === 0) {
      return NextResponse.json(
        { error: `No games found for '${username}'. They may have no public games.` },
        { status: 404 }
      );
    }

    // 2. Parse and flatten all games
    const rawGames = lines.map((line) => JSON.parse(line));
    const games = rawGames.map(flattenGame).filter(Boolean);

    if (games.length === 0) {
      return NextResponse.json(
        { error: `Could not parse any games for '${username}'.` },
        { status: 422 }
      );
    }

    // 3. Compute all analytics in-memory (mirrors dbt models)
    const profile = buildProfile(games, username);
    const openings = buildOpenings(games, username);
    const recommendations = buildRecommendations(games, username);
    const recentGames = buildRecentGames(games, username);
    const timeSeries = buildTimeSeries(games, username);

    return NextResponse.json({
      profile,
      openings: openings.sort((a, b) => b.games_played - a.games_played).slice(0, 50),
      recommendations: recommendations.slice(0, 30),
      recentGames,
      timeSeries,
      meta: {
        gamesAnalyzed: games.length,
        mode: "standalone",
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
