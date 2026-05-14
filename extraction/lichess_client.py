"""
Lichess API Client
==================
Fetches game data for a given username from the Lichess public API.
Supports streaming NDJSON responses for large game histories.

Lichess API docs: https://lichess.org/api
"""

import requests
import ndjson
import logging
import time
from typing import Generator, Optional

logger = logging.getLogger(__name__)

LICHESS_API_BASE = "https://lichess.org/api"

# Lichess rate limits: ~20 req/s for API, but we are polite
REQUEST_DELAY = 0.5  # seconds between paginated requests


class LichessClient:
    """Client for the Lichess public API."""

    def __init__(self, api_base: str = LICHESS_API_BASE, token: Optional[str] = None):
        self.api_base = api_base.rstrip("/")
        self.session = requests.Session()
        self.session.headers.update({
            "Accept": "application/x-ndjson",
        })
        if token:
            self.session.headers["Authorization"] = f"Bearer {token}"

    def get_user_games(
        self,
        username: str,
        max_games: int = 500,
        since: Optional[int] = None,
        until: Optional[int] = None,
        rated: Optional[bool] = None,
        perf_type: Optional[str] = None,
        with_opening: bool = True,
        with_analysis: bool = True,
        with_moves: bool = True,
        with_clocks: bool = True,
    ) -> list[dict]:
        """
        Fetch games for a given Lichess username.
        
        Args:
            username:       Lichess username
            max_games:      Maximum number of games to fetch
            since:          Fetch games played since this epoch timestamp (ms)
            until:          Fetch games played until this epoch timestamp (ms)
            rated:          Filter for rated/unrated games
            perf_type:      Filter by time control (bullet, blitz, rapid, classical, etc.)
            with_opening:   Include opening information
            with_analysis:  Include computer analysis if available
            with_moves:     Include the list of moves
            with_clocks:    Include clock data
            
        Returns:
            List of game dictionaries in Lichess NDJSON format.
        """
        url = f"{self.api_base}/games/user/{username}"
        params = {
            "max": max_games,
            "opening": str(with_opening).lower(),
            "evals": str(with_analysis).lower(),
            "moves": str(with_moves).lower(),
            "clocks": str(with_clocks).lower(),
            "pgnInJson": "true",
        }
        if since is not None:
            params["since"] = since
        if until is not None:
            params["until"] = until
        if rated is not None:
            params["rated"] = str(rated).lower()
        if perf_type is not None:
            params["perfType"] = perf_type

        logger.info(f"Fetching up to {max_games} games for user '{username}' from Lichess...")
        
        try:
            response = self.session.get(url, params=params, stream=True, timeout=120)
            response.raise_for_status()
        except requests.exceptions.HTTPError as e:
            if response.status_code == 429:
                logger.warning("Rate limited by Lichess. Waiting 60 seconds...")
                time.sleep(60)
                return self.get_user_games(username, max_games, since, until, rated, perf_type)
            elif response.status_code == 404:
                logger.error(f"User '{username}' not found on Lichess.")
                return []
            else:
                logger.error(f"HTTP error fetching games: {e}")
                raise
        except requests.exceptions.RequestException as e:
            logger.error(f"Request error fetching games for '{username}': {e}")
            raise

        # Parse NDJSON stream
        games = []
        for line in response.iter_lines():
            if line:
                import json
                game = json.loads(line.decode("utf-8"))
                games.append(game)
                if len(games) >= max_games:
                    break

        logger.info(f"Fetched {len(games)} games for user '{username}'.")
        return games

    def stream_user_games(
        self,
        username: str,
        **kwargs
    ) -> Generator[dict, None, None]:
        """
        Stream games one at a time for memory-efficient processing.
        Useful for users with 10k+ games.
        """
        url = f"{self.api_base}/games/user/{username}"
        params = {
            "max": kwargs.get("max_games", 5000),
            "opening": "true",
            "evals": "true",
            "moves": "true",
            "clocks": "true",
            "pgnInJson": "true",
        }
        if kwargs.get("since"):
            params["since"] = kwargs["since"]

        response = self.session.get(url, params=params, stream=True, timeout=300)
        response.raise_for_status()

        import json
        for line in response.iter_lines():
            if line:
                yield json.loads(line.decode("utf-8"))

    def get_user_profile(self, username: str) -> Optional[dict]:
        """Fetch basic profile info for a Lichess user."""
        url = f"{self.api_base}/user/{username}"
        self.session.headers["Accept"] = "application/json"
        try:
            response = self.session.get(url, timeout=30)
            response.raise_for_status()
            return response.json()
        except requests.exceptions.HTTPError:
            logger.error(f"Could not fetch profile for '{username}'.")
            return None
        finally:
            self.session.headers["Accept"] = "application/x-ndjson"
