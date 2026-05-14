-- =============================================================
-- Chess Analytics Pipeline - Cache Schema
-- PostgreSQL acts as a smart cache for Lichess game data.
-- Games are fetched on-demand and cached for repeated lookups.
-- =============================================================

-- Cached games table: one row per game fetched from Lichess
CREATE TABLE IF NOT EXISTS cached_games (
    game_id             TEXT PRIMARY KEY,               -- Lichess game ID
    rated               BOOLEAN,
    variant             TEXT DEFAULT 'standard',
    speed               TEXT,                           -- bullet, blitz, rapid, classical
    perf_type           TEXT,
    created_at          BIGINT,                         -- epoch ms (when game was played)
    last_move_at        BIGINT,                         -- epoch ms
    status              TEXT,                           -- mate, resign, draw, timeout, outoftime, etc.

    -- Players
    white_username      TEXT,
    white_rating        INTEGER,
    white_rating_diff   INTEGER,
    black_username      TEXT,
    black_rating        INTEGER,
    black_rating_diff   INTEGER,

    -- Result
    winner              TEXT,                           -- 'white', 'black', or NULL for draw

    -- Opening
    opening_eco         TEXT,                           -- ECO code e.g. B20
    opening_name        TEXT,                           -- e.g. "Sicilian Defense"
    opening_ply         INTEGER,                        -- number of half-moves in opening phase

    -- Moves & Clock
    moves               TEXT,                           -- space-separated move list
    num_moves           INTEGER,                        -- total number of full moves
    clock_initial       INTEGER,                        -- initial clock in seconds
    clock_increment     INTEGER,                        -- increment in seconds
    clock_total_time    INTEGER,                        -- total time in seconds

    -- Analysis (if available from Lichess)
    analysis_json       JSONB,                          -- per-move evaluations

    -- Cache metadata
    cached_at           TIMESTAMP DEFAULT NOW()
);

-- Indexes for efficient lookups by username and opening
CREATE INDEX IF NOT EXISTS idx_cached_games_white ON cached_games(white_username);
CREATE INDEX IF NOT EXISTS idx_cached_games_black ON cached_games(black_username);
CREATE INDEX IF NOT EXISTS idx_cached_games_opening ON cached_games(opening_eco);
CREATE INDEX IF NOT EXISTS idx_cached_games_created ON cached_games(created_at);
CREATE INDEX IF NOT EXISTS idx_cached_games_speed ON cached_games(speed);

-- Cache metadata: tracks when each username was last fetched
CREATE TABLE IF NOT EXISTS user_cache_meta (
    username            TEXT PRIMARY KEY,
    last_fetched        BIGINT NOT NULL,                -- epoch ms of last API fetch
    game_count          INTEGER DEFAULT 0,
    updated_at          TIMESTAMP DEFAULT NOW()
);
