"""
Lichess ETL DAG
===============
Apache Airflow DAG that orchestrates the daily extraction of chess game data
from the Lichess API, parses PGN data, and loads it into PostgreSQL.

Schedule: Daily at 02:00 UTC
"""

from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.models import Variable

import sys
import os
import logging

# Add extraction module to path
sys.path.insert(0, "/opt/airflow")

logger = logging.getLogger(__name__)

# Default DAG args
default_args = {
    "owner": "chess_analytics",
    "depends_on_past": False,
    "email_on_failure": False,
    "email_on_retry": False,
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
}

# List of target usernames to track
# Can be overridden via Airflow Variables
DEFAULT_TARGET_USERS = [
    "DrNykterstein",   # Magnus Carlsen
    "FairChess_on_YouTube",
    "nihalsarin2004",  # Nihal Sarin
]


def extract_and_load_user(username: str, max_games: int = 500, **context):
    """
    Extract games for a single user from Lichess and load into PostgreSQL.
    This is an incremental extraction — only fetches games since last ingestion.
    """
    from extraction.lichess_client import LichessClient
    from extraction.pgn_parser import flatten_games
    from extraction.loader import load_games, log_ingestion, get_last_ingestion_time, get_db_connection

    conn = get_db_connection()
    
    try:
        # Check when we last ingested this user
        since = get_last_ingestion_time(username, conn)
        if since:
            logger.info(f"Incremental extraction for '{username}' since epoch {since}")
            # Add 1ms to avoid re-fetching the last game
            since = since + 1
        else:
            logger.info(f"Full extraction for '{username}' (first run)")

        # Extract
        client = LichessClient()
        games = client.get_user_games(
            username=username,
            max_games=max_games,
            since=since,
            with_opening=True,
            with_analysis=True,
            with_moves=True,
        )

        if not games:
            logger.info(f"No new games found for '{username}'.")
            log_ingestion(username, 0, "success", conn)
            return 0

        # Transform (flatten)
        flat_games = flatten_games(games)

        # Load
        loaded = load_games(flat_games, conn)

        # Log
        log_ingestion(username, loaded, "success", conn)
        logger.info(f"Successfully loaded {loaded} games for '{username}'.")
        return loaded

    except Exception as e:
        log_ingestion(username, 0, "failed", conn)
        logger.error(f"ETL failed for '{username}': {e}")
        raise
    finally:
        conn.close()


def get_target_users():
    """Get list of target usernames from Airflow Variables or defaults."""
    try:
        users = Variable.get("chess_target_users", deserialize_json=True)
        return users
    except Exception:
        return DEFAULT_TARGET_USERS


# =============================================================
# DAG Definition
# =============================================================

with DAG(
    dag_id="lichess_etl_pipeline",
    default_args=default_args,
    description="Daily extraction of Lichess game data for chess analytics",
    schedule_interval="0 2 * * *",  # Daily at 2:00 AM UTC
    start_date=datetime(2024, 1, 1),
    catchup=False,
    tags=["chess", "etl", "lichess"],
    max_active_runs=1,
) as dag:

    target_users = get_target_users()

    # Create a parallel task for each target user
    for user in target_users:
        PythonOperator(
            task_id=f"extract_load_{user.lower()}",
            python_callable=extract_and_load_user,
            op_kwargs={"username": user, "max_games": 500},
            execution_timeout=timedelta(minutes=15),
        )
