"""
Database Loader
===============
Loads flattened game data into PostgreSQL raw.games table
using batch upserts (INSERT ... ON CONFLICT DO UPDATE).

Handles connection management, batch sizing, and ingestion logging.
"""

import os
import logging
from datetime import datetime
from typing import Optional

import psycopg2
import psycopg2.extras

logger = logging.getLogger(__name__)

# Column order matching raw.games schema
GAME_COLUMNS = [
    "id", "rated", "variant", "speed", "perf_type",
    "created_at", "last_move_at", "status",
    "white_user_id", "white_rating", "white_rating_diff",
    "black_user_id", "black_rating", "black_rating_diff",
    "winner",
    "opening_eco", "opening_name", "opening_ply",
    "moves", "pgn",
    "clock_initial", "clock_increment", "clock_total_time",
    "analysis_json", "source",
]


def get_db_connection(
    host: Optional[str] = None,
    port: Optional[int] = None,
    dbname: Optional[str] = None,
    user: Optional[str] = None,
    password: Optional[str] = None,
):
    """
    Create a PostgreSQL connection using env vars or explicit params.
    """
    conn = psycopg2.connect(
        host=host or os.getenv("POSTGRES_HOST", "localhost"),
        port=port or int(os.getenv("POSTGRES_PORT", "5432")),
        dbname=dbname or os.getenv("POSTGRES_DB", "chess_analytics"),
        user=user or os.getenv("POSTGRES_USER", "chess_admin"),
        password=password or os.getenv("POSTGRES_PASSWORD", "chess_pipeline_2024"),
    )
    conn.autocommit = False
    return conn


def load_games(games: list[dict], conn=None, batch_size: int = 100) -> int:
    """
    Load flattened game dicts into raw.games table via upsert.
    
    Args:
        games:      List of flat game dicts (from pgn_parser.flatten_games)
        conn:       Optional existing DB connection. If None, creates a new one.
        batch_size: Number of rows per INSERT batch
        
    Returns:
        Number of games successfully loaded.
    """
    if not games:
        logger.info("No games to load.")
        return 0

    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()

    loaded = 0
    try:
        cur = conn.cursor()

        # Build the INSERT ... ON CONFLICT statement
        cols = ", ".join(GAME_COLUMNS)
        placeholders = ", ".join([f"%({col})s" for col in GAME_COLUMNS])
        
        # On conflict, update all non-PK columns
        update_cols = [c for c in GAME_COLUMNS if c != "id"]
        update_set = ", ".join([f"{c} = EXCLUDED.{c}" for c in update_cols])
        
        insert_sql = f"""
            INSERT INTO raw.games ({cols})
            VALUES ({placeholders})
            ON CONFLICT (id) DO UPDATE SET
                {update_set},
                ingested_at = NOW()
        """

        # Process in batches
        for i in range(0, len(games), batch_size):
            batch = games[i : i + batch_size]
            try:
                psycopg2.extras.execute_batch(cur, insert_sql, batch, page_size=batch_size)
                conn.commit()
                loaded += len(batch)
                logger.info(f"Loaded batch {i // batch_size + 1}: {len(batch)} games (total: {loaded})")
            except Exception as e:
                conn.rollback()
                logger.error(f"Error loading batch starting at index {i}: {e}")
                # Try individual inserts for this batch to salvage what we can
                for game in batch:
                    try:
                        cur.execute(insert_sql, game)
                        conn.commit()
                        loaded += 1
                    except Exception as e2:
                        conn.rollback()
                        logger.error(f"Failed to load game {game.get('id')}: {e2}")

        logger.info(f"Total games loaded: {loaded}/{len(games)}")

    except Exception as e:
        logger.error(f"Fatal error during load: {e}")
        conn.rollback()
        raise
    finally:
        if own_conn:
            conn.close()

    return loaded


def log_ingestion(
    username: str,
    games_fetched: int,
    status: str = "success",
    conn=None
):
    """Log an ingestion run to raw.ingestion_log."""
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO raw.ingestion_log (username, games_fetched, completed_at, status)
            VALUES (%s, %s, %s, %s)
            """,
            (username, games_fetched, datetime.utcnow(), status),
        )
        conn.commit()
    except Exception as e:
        logger.error(f"Failed to log ingestion for {username}: {e}")
        conn.rollback()
    finally:
        if own_conn:
            conn.close()


def get_last_ingestion_time(username: str, conn=None) -> Optional[int]:
    """
    Get the epoch ms timestamp of the last successful ingestion for a user.
    Used to only fetch new games since last run (incremental extraction).
    
    Returns:
        Epoch timestamp in ms, or None if user has never been ingested.
    """
    own_conn = conn is None
    if own_conn:
        conn = get_db_connection()
    
    try:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT MAX(g.last_move_at)
            FROM raw.games g
            WHERE g.white_user_id = %s OR g.black_user_id = %s
            """,
            (username.lower(), username.lower()),
        )
        row = cur.fetchone()
        return row[0] if row and row[0] else None
    except Exception as e:
        logger.error(f"Error querying last ingestion time for {username}: {e}")
        return None
    finally:
        if own_conn:
            conn.close()
