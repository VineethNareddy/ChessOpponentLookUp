import { query } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * POST /api/ingest
 * Trigger an on-demand ingestion of a Lichess user's games.
 * This calls the extraction pipeline directly (for the dashboard's
 * "search & analyze" flow without waiting for the Airflow schedule).
 */
export async function POST(request) {
  const body = await request.json();
  const { username, maxGames = 300 } = body;

  if (!username) {
    return NextResponse.json(
      { error: "Missing 'username' in request body" },
      { status: 400 }
    );
  }

  try {
    // For the Next.js dashboard, we call the Lichess API directly
    // and do the ELT inline. In production, this would trigger an Airflow DAG run.
    const lichessUrl = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${maxGames}&opening=true&evals=true&moves=true&clocks=true&pgnInJson=true`;

    const response = await fetch(lichessUrl, {
      headers: {
        Accept: "application/x-ndjson",
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { error: `Lichess user '${username}' not found.` },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: `Lichess API error: ${response.status}` },
        { status: 502 }
      );
    }

    const text = await response.text();
    const lines = text.trim().split("\n").filter(Boolean);
    const games = lines.map((line) => JSON.parse(line));

    if (games.length === 0) {
      return NextResponse.json({ message: "No games found for this user.", loaded: 0 });
    }

    // Flatten and load each game
    let loaded = 0;
    for (const game of games) {
      const flat = flattenGame(game);
      if (!flat) continue;

      try {
        await query(
          `INSERT INTO raw.games (
            id, rated, variant, speed, perf_type, created_at, last_move_at, status,
            white_user_id, white_rating, white_rating_diff,
            black_user_id, black_rating, black_rating_diff,
            winner, opening_eco, opening_name, opening_ply,
            moves, pgn, clock_initial, clock_increment, clock_total_time,
            analysis_json, source
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25
          )
          ON CONFLICT (id) DO UPDATE SET
            analysis_json = EXCLUDED.analysis_json,
            ingested_at = NOW()`,
          [
            flat.id, flat.rated, flat.variant, flat.speed, flat.perf_type,
            flat.created_at, flat.last_move_at, flat.status,
            flat.white_user_id, flat.white_rating, flat.white_rating_diff,
            flat.black_user_id, flat.black_rating, flat.black_rating_diff,
            flat.winner, flat.opening_eco, flat.opening_name, flat.opening_ply,
            flat.moves, flat.pgn, flat.clock_initial, flat.clock_increment,
            flat.clock_total_time, flat.analysis_json, flat.source,
          ]
        );
        loaded++;
      } catch (err) {
        console.error(`Failed to insert game ${flat.id}:`, err.message);
      }
    }

    // Log ingestion
    await query(
      `INSERT INTO raw.ingestion_log (username, games_fetched, completed_at, status) VALUES ($1, $2, NOW(), $3)`,
      [username.toLowerCase(), loaded, "success"]
    );

    // Refresh materialized views / run dbt (in production).
    // For now, we rely on the dbt views being live views (not materialized).

    return NextResponse.json({
      message: `Successfully ingested ${loaded} games for '${username}'.`,
      loaded,
      total: games.length,
    });
  } catch (error) {
    console.error("Ingest error:", error);
    return NextResponse.json(
      { error: "Ingestion failed: " + error.message },
      { status: 500 }
    );
  }
}

function flattenGame(game) {
  try {
    const players = game.players || {};
    const white = players.white || {};
    const black = players.black || {};
    const opening = game.opening || {};
    const clock = game.clock || {};

    return {
      id: game.id,
      rated: game.rated || false,
      variant: game.variant || "standard",
      speed: game.speed,
      perf_type: game.perf,
      created_at: game.createdAt,
      last_move_at: game.lastMoveAt,
      status: game.status,
      white_user_id: (white.user?.id || white.user?.name || "").toLowerCase(),
      white_rating: white.rating,
      white_rating_diff: white.ratingDiff,
      black_user_id: (black.user?.id || black.user?.name || "").toLowerCase(),
      black_rating: black.rating,
      black_rating_diff: black.ratingDiff,
      winner: game.winner || null,
      opening_eco: opening.eco,
      opening_name: opening.name,
      opening_ply: opening.ply,
      moves: game.moves,
      pgn: game.pgn,
      clock_initial: clock.initial,
      clock_increment: clock.increment,
      clock_total_time: clock.totalTime,
      analysis_json: game.analysis ? JSON.stringify(game.analysis) : null,
      source: "lichess",
    };
  } catch {
    return null;
  }
}
