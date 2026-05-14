-- =============================================================
-- Chess Analytics Pipeline - Raw Schema
-- This schema holds the unprocessed data loaded by the
-- extraction scripts. dbt models will transform from here.
-- =============================================================

CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS analytics;

-- Raw games table: one row per game extracted from Lichess
CREATE TABLE IF NOT EXISTS raw.games (
    id                  TEXT PRIMARY KEY,               -- Lichess game ID
    rated               BOOLEAN,
    variant             TEXT,
    speed               TEXT,                           -- bullet, blitz, rapid, classical
    perf_type           TEXT,
    created_at          BIGINT,                         -- epoch ms
    last_move_at        BIGINT,                         -- epoch ms
    status              TEXT,                           -- mate, resign, draw, timeout, etc.
    
    -- Players
    white_user_id       TEXT,
    white_rating        INTEGER,
    white_rating_diff   INTEGER,
    black_user_id       TEXT,
    black_rating        INTEGER,
    black_rating_diff   INTEGER,
    
    -- Result
    winner              TEXT,                           -- white, black, or NULL for draw

    -- Opening
    opening_eco         TEXT,                           -- ECO code e.g. B20
    opening_name        TEXT,                           -- e.g. "Sicilian Defense"
    opening_ply         INTEGER,                        -- number of half-moves in opening
    
    -- Moves & Analysis
    moves               TEXT,                           -- space-separated move list
    pgn                 TEXT,                           -- full PGN text
    clock_initial       INTEGER,                        -- initial clock in seconds
    clock_increment     INTEGER,                        -- increment in seconds
    clock_total_time    INTEGER,                        -- total time in seconds
    
    -- Analysis (if available from Lichess)
    analysis_json       JSONB,                          -- per-move evaluations
    
    -- Metadata
    ingested_at         TIMESTAMP DEFAULT NOW(),
    source              TEXT DEFAULT 'lichess'
);

-- Index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_raw_games_white ON raw.games(white_user_id);
CREATE INDEX IF NOT EXISTS idx_raw_games_black ON raw.games(black_user_id);
CREATE INDEX IF NOT EXISTS idx_raw_games_opening ON raw.games(opening_eco);
CREATE INDEX IF NOT EXISTS idx_raw_games_created ON raw.games(created_at);

-- Track which users have been ingested and when
CREATE TABLE IF NOT EXISTS raw.ingestion_log (
    id              SERIAL PRIMARY KEY,
    username        TEXT NOT NULL,
    games_fetched   INTEGER DEFAULT 0,
    started_at      TIMESTAMP DEFAULT NOW(),
    completed_at    TIMESTAMP,
    status          TEXT DEFAULT 'running'               -- running, success, failed
);

CREATE INDEX IF NOT EXISTS idx_ingestion_log_user ON raw.ingestion_log(username);
