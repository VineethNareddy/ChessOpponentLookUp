/**
 * Standalone Analytics Engine
 * ===========================
 * Computes all chess analytics in-memory from raw Lichess game data.
 * Used when PostgreSQL is not available (standalone mode).
 * Mirrors the same logic as the dbt SQL models.
 */

/**
 * Flatten a raw Lichess NDJSON game object into a clean record.
 */
export function flattenGame(game) {
  try {
    const players = game.players || {};
    const white = players.white || {};
    const black = players.black || {};
    const opening = game.opening || {};
    const clock = game.clock || {};
    const moves = game.moves || "";

    const winner = game.winner || null;
    const whiteScore = winner === "white" ? 1.0 : winner === "black" ? 0.0 : 0.5;
    const blackScore = winner === "black" ? 1.0 : winner === "white" ? 0.0 : 0.5;

    return {
      game_id: game.id,
      rated: game.rated || false,
      variant: game.variant || "standard",
      speed: game.speed || "unknown",
      perf_type: game.perf,
      played_at: game.createdAt ? new Date(game.createdAt).toISOString() : null,
      ended_at: game.lastMoveAt ? new Date(game.lastMoveAt).toISOString() : null,
      status: game.status,

      white_username: (white.user?.id || white.user?.name || "anonymous").toLowerCase(),
      white_rating: white.rating || null,
      white_rating_diff: white.ratingDiff || null,
      black_username: (black.user?.id || black.user?.name || "anonymous").toLowerCase(),
      black_rating: black.rating || null,
      black_rating_diff: black.ratingDiff || null,

      winner,
      white_score: whiteScore,
      black_score: blackScore,

      opening_eco: opening.eco || null,
      opening_name: opening.name || null,
      opening_family: opening.name ? opening.name.split(":")[0].trim() : null,
      opening_ply: opening.ply || null,

      moves,
      total_plies: moves ? moves.split(" ").length : 0,

      clock_initial: clock.initial || null,
      clock_increment: clock.increment || null,

      analysis: game.analysis || null,
    };
  } catch {
    return null;
  }
}

/**
 * Build player profile (mirrors dim_players)
 */
export function buildProfile(games, username) {
  const lower = username.toLowerCase();
  let totalGames = 0, wins = 0, draws = 0, losses = 0;
  let ratings = [];
  let speedCounts = { bullet: 0, blitz: 0, rapid: 0, classical: 0 };
  let firstGame = null, lastGame = null;

  for (const g of games) {
    const isWhite = g.white_username === lower;
    const isBlack = g.black_username === lower;
    if (!isWhite && !isBlack) continue;

    totalGames++;
    const score = isWhite ? g.white_score : g.black_score;
    const rating = isWhite ? g.white_rating : g.black_rating;

    if (score === 1.0) wins++;
    else if (score === 0.5) draws++;
    else losses++;

    if (rating) ratings.push(rating);
    if (g.speed && speedCounts[g.speed] !== undefined) speedCounts[g.speed]++;

    if (!firstGame || g.played_at < firstGame) firstGame = g.played_at;
    if (!lastGame || g.played_at > lastGame) lastGame = g.played_at;
  }

  const avgRating = ratings.length > 0 ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : null;
  const peakRating = ratings.length > 0 ? Math.max(...ratings) : null;
  const winRate = totalGames > 0 ? Math.round((wins + draws * 0.5) / totalGames * 1000) / 10 : 0;

  const preferredTC = Object.entries(speedCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "blitz";

  return {
    username: lower,
    total_games: totalGames,
    wins,
    draws,
    losses,
    win_rate_pct: winRate,
    avg_rating: avgRating,
    peak_rating: peakRating,
    first_game_at: firstGame,
    last_game_at: lastGame,
    bullet_games: speedCounts.bullet,
    blitz_games: speedCounts.blitz,
    rapid_games: speedCounts.rapid,
    classical_games: speedCounts.classical,
    preferred_time_control: preferredTC,
  };
}

/**
 * Build opening repertoire (mirrors fct_player_openings)
 */
export function buildOpenings(games, username) {
  const lower = username.toLowerCase();
  const map = new Map(); // key: `${eco}-${color}-${speed}`

  for (const g of games) {
    const isWhite = g.white_username === lower;
    const isBlack = g.black_username === lower;
    if (!isWhite && !isBlack) continue;
    if (!g.opening_eco) continue;

    const color = isWhite ? "white" : "black";
    const score = isWhite ? g.white_score : g.black_score;
    const playerRating = isWhite ? g.white_rating : g.black_rating;
    const oppRating = isWhite ? g.black_rating : g.white_rating;
    const speed = g.speed || "unknown";

    const key = `${g.opening_eco}-${color}-${speed}`;
    if (!map.has(key)) {
      map.set(key, {
        opening_eco: g.opening_eco,
        opening_name: g.opening_name,
        opening_family: g.opening_family,
        color,
        speed,
        games_played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        player_ratings: [],
        opp_ratings: [],
        plies: [],
        first_played: g.played_at,
        last_played: g.played_at,
      });
    }

    const entry = map.get(key);
    entry.games_played++;
    if (score === 1.0) entry.wins++;
    else if (score === 0.5) entry.draws++;
    else entry.losses++;
    if (playerRating) entry.player_ratings.push(playerRating);
    if (oppRating) entry.opp_ratings.push(oppRating);
    if (g.total_plies) entry.plies.push(g.total_plies);
    if (g.played_at < entry.first_played) entry.first_played = g.played_at;
    if (g.played_at > entry.last_played) entry.last_played = g.played_at;
  }

  return Array.from(map.values()).map((e) => ({
    opening_eco: e.opening_eco,
    opening_name: e.opening_name,
    opening_family: e.opening_family,
    color: e.color,
    speed: e.speed,
    games_played: e.games_played,
    wins: e.wins,
    draws: e.draws,
    losses: e.losses,
    win_rate_pct: Math.round(((e.wins + e.draws * 0.5) / e.games_played) * 1000) / 10,
    avg_player_rating: e.player_ratings.length ? Math.round(e.player_ratings.reduce((a, b) => a + b, 0) / e.player_ratings.length) : null,
    avg_opponent_rating: e.opp_ratings.length ? Math.round(e.opp_ratings.reduce((a, b) => a + b, 0) / e.opp_ratings.length) : null,
    avg_game_length_plies: e.plies.length ? Math.round(e.plies.reduce((a, b) => a + b, 0) / e.plies.length) : null,
    first_played: e.first_played,
    last_played: e.last_played,
  }));
}

/**
 * Build recommendations (mirrors recommendation_engine)
 */
export function buildRecommendations(games, username, minGames = 3) {
  const lower = username.toLowerCase();
  // We need the OPPONENT's opening stats to find their weaknesses
  const openings = buildOpenings(games, lower);

  const recs = [];

  for (const op of openings) {
    if (op.games_played < minGames) continue;

    // If opponent plays this opening as white, we'd play black against it
    // If opponent plays this opening as black, we'd play white against it
    const recommendedColor = op.color === "white" ? "black" : "white";
    const opportunityScore = Math.round((100 - op.win_rate_pct) * 10) / 10;

    const confidence =
      op.games_played >= 20 ? "high" :
      op.games_played >= 10 ? "medium" : "low";

    recs.push({
      recommended_color: recommendedColor,
      opening_eco: op.opening_eco,
      opening_name: op.opening_name,
      opening_family: op.opening_family,
      speed: op.speed,
      games_played: op.games_played,
      opponent_wins: op.wins,
      draws: op.draws,
      opponent_losses: op.losses,
      opponent_win_rate: op.win_rate_pct,
      opportunity_score: opportunityScore,
      confidence,
      avg_opponent_rating: op.avg_opponent_rating,
      last_played: op.last_played,
    });
  }

  // Sort by opportunity score descending, then add rank
  recs.sort((a, b) => b.opportunity_score - a.opportunity_score || b.games_played - a.games_played);

  // Assign rank within each color
  const whiteRecs = recs.filter(r => r.recommended_color === "white");
  const blackRecs = recs.filter(r => r.recommended_color === "black");
  whiteRecs.forEach((r, i) => r.rank_in_color = i + 1);
  blackRecs.forEach((r, i) => r.rank_in_color = i + 1);

  return [...whiteRecs, ...blackRecs];
}

/**
 * Build recent games list
 */
export function buildRecentGames(games, username, limit = 20) {
  const lower = username.toLowerCase();

  return games
    .filter(g => g.white_username === lower || g.black_username === lower)
    .sort((a, b) => (b.played_at || "").localeCompare(a.played_at || ""))
    .slice(0, limit)
    .map(g => {
      const isWhite = g.white_username === lower;
      return {
        game_id: g.game_id,
        played_at: g.played_at,
        speed: g.speed,
        opening_name: g.opening_name,
        opening_eco: g.opening_eco,
        white_username: g.white_username,
        white_rating: g.white_rating,
        black_username: g.black_username,
        black_rating: g.black_rating,
        winner: g.winner,
        status: g.status,
        total_plies: g.total_plies,
        player_score: isWhite ? g.white_score : g.black_score,
        player_color: isWhite ? "white" : "black",
      };
    });
}

/**
 * Build time series (monthly aggregation)
 */
export function buildTimeSeries(games, username) {
  const lower = username.toLowerCase();
  const monthMap = new Map();

  for (const g of games) {
    const isWhite = g.white_username === lower;
    const isBlack = g.black_username === lower;
    if (!isWhite && !isBlack) continue;
    if (!g.played_at) continue;

    const date = new Date(g.played_at);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, { scores: [], ratings: [], count: 0 });
    }

    const entry = monthMap.get(monthKey);
    const score = isWhite ? g.white_score : g.black_score;
    const rating = isWhite ? g.white_rating : g.black_rating;

    entry.scores.push(score);
    if (rating) entry.ratings.push(rating);
    entry.count++;
  }

  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month: `${month}-01T00:00:00Z`,
      games: data.count,
      win_rate_pct: Math.round((data.scores.reduce((a, b) => a + b, 0) / data.scores.length) * 1000) / 10,
      avg_rating: data.ratings.length ? Math.round(data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length) : null,
    }));
}
