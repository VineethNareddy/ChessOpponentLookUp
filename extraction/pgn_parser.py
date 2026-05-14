"""
PGN Parser & Game Flattener
============================
Transforms raw Lichess NDJSON game objects into flat dictionaries
suitable for insertion into PostgreSQL raw.games table.

Handles:
- Extracting player info from nested 'players' object
- Parsing opening data
- Extracting clock information
- Serializing analysis evaluations to JSON
"""

import json
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def flatten_game(game: dict) -> Optional[dict]:
    """
    Flatten a single Lichess NDJSON game object into a row dict
    matching the raw.games schema.
    
    Args:
        game: Raw game dict from Lichess API
        
    Returns:
        Flat dict ready for DB insertion, or None if game is invalid.
    """
    try:
        game_id = game.get("id")
        if not game_id:
            logger.warning("Game missing 'id', skipping.")
            return None

        players = game.get("players", {})
        white = players.get("white", {})
        black = players.get("black", {})

        opening = game.get("opening", {})
        clock = game.get("clock", {})

        # Extract analysis if present
        analysis = game.get("analysis")
        analysis_json = json.dumps(analysis) if analysis else None

        return {
            "id": game_id,
            "rated": game.get("rated", False),
            "variant": game.get("variant", "standard"),
            "speed": game.get("speed"),
            "perf_type": game.get("perf"),
            "created_at": game.get("createdAt"),
            "last_move_at": game.get("lastMoveAt"),
            "status": game.get("status"),
            
            # Players
            "white_user_id": white.get("user", {}).get("id", white.get("user", {}).get("name")),
            "white_rating": white.get("rating"),
            "white_rating_diff": white.get("ratingDiff"),
            "black_user_id": black.get("user", {}).get("id", black.get("user", {}).get("name")),
            "black_rating": black.get("rating"),
            "black_rating_diff": black.get("ratingDiff"),
            
            # Result
            "winner": game.get("winner"),  # "white", "black", or None (draw)
            
            # Opening
            "opening_eco": opening.get("eco"),
            "opening_name": opening.get("name"),
            "opening_ply": opening.get("ply"),
            
            # Moves
            "moves": game.get("moves"),
            "pgn": game.get("pgn"),
            
            # Clock
            "clock_initial": clock.get("initial"),
            "clock_increment": clock.get("increment"),
            "clock_total_time": clock.get("totalTime"),
            
            # Analysis
            "analysis_json": analysis_json,
            
            # Source
            "source": "lichess",
        }

    except Exception as e:
        logger.error(f"Error flattening game {game.get('id', 'unknown')}: {e}")
        return None


def flatten_games(games: list[dict]) -> list[dict]:
    """
    Flatten a batch of Lichess game objects.
    
    Args:
        games: List of raw game dicts from Lichess API
        
    Returns:
        List of flat dicts ready for DB insertion. Invalid games are filtered out.
    """
    results = []
    skipped = 0
    for game in games:
        flat = flatten_game(game)
        if flat:
            results.append(flat)
        else:
            skipped += 1
    
    if skipped > 0:
        logger.warning(f"Skipped {skipped} invalid games out of {len(games)} total.")
    
    logger.info(f"Flattened {len(results)} games successfully.")
    return results


def calculate_centipawn_loss(analysis: list[dict], color: str) -> Optional[float]:
    """
    Calculate the average centipawn loss (ACPL) for a player from
    Lichess analysis data.
    
    ACPL is a key accuracy metric: lower = more accurate play.
    
    Args:
        analysis: List of per-move analysis dicts from Lichess
                  Each has 'eval' (centipawn) or 'mate' and optional 'judgment'
        color:    'white' or 'black'
        
    Returns:
        Average centipawn loss as a float, or None if no analysis available.
    """
    if not analysis:
        return None

    losses = []
    # Moves alternate: index 0 = white's 1st move, index 1 = black's 1st move, etc.
    start_index = 0 if color == "white" else 1

    for i in range(start_index, len(analysis), 2):
        move_data = analysis[i]
        # Lichess provides judgment with 'inaccuracy', 'mistake', 'blunder'
        # Each has a 'name' and 'comment' field
        judgment = move_data.get("judgment")
        if judgment:
            # Judgment contains the eval swing
            pass  # We compute from eval differences below

        # Compute loss from eval differences
        if i > 0 and "eval" in analysis[i] and "eval" in analysis[i - 1]:
            prev_eval = analysis[i - 1]["eval"]
            curr_eval = analysis[i]["eval"]
            
            if color == "white":
                loss = prev_eval - curr_eval
            else:
                loss = curr_eval - prev_eval
            
            # Only count losses (positive values = player got worse position)
            if loss > 0:
                losses.append(loss)

    if not losses:
        return 0.0

    return round(sum(losses) / len(losses), 2)


def count_blunders(analysis: list[dict], color: str) -> dict:
    """
    Count inaccuracies, mistakes, and blunders for a given color
    from Lichess analysis data.
    
    Args:
        analysis: List of per-move analysis dicts from Lichess
        color:    'white' or 'black'
        
    Returns:
        Dict with counts: {'inaccuracies': int, 'mistakes': int, 'blunders': int}
    """
    counts = {"inaccuracies": 0, "mistakes": 0, "blunders": 0}
    
    if not analysis:
        return counts

    start_index = 0 if color == "white" else 1

    for i in range(start_index, len(analysis), 2):
        move_data = analysis[i]
        judgment = move_data.get("judgment")
        if judgment:
            name = judgment.get("name", "").lower()
            if name == "inaccuracy":
                counts["inaccuracies"] += 1
            elif name == "mistake":
                counts["mistakes"] += 1
            elif name == "blunder":
                counts["blunders"] += 1

    return counts
