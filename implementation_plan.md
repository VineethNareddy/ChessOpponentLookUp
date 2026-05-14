# Automated Chess Analytics Pipeline

This project builds an on-demand chess opponent analysis tool. A user enters any Lichess username, and the app fetches their game history, caches it locally, and surfaces opening vulnerabilities, performance trends, and strategic recommendations through a rich interactive dashboard.

## Problem Context

The goal is to help a player prepare against a specific opponent by analyzing their historical games. The app answers: *"Given that I'm playing against `opponent123`, what opening should I play and what are their weaknesses?"*

---

## Architecture

```
User searches username
        │
        ▼
Next.js Dashboard (filters UI)
        │
        ▼
API Route → Check Postgres cache
        │
        ├── Cache miss / stale → Lichess API (fetch delta only)
        │                              │
        │                        Parse + store in Postgres
        │
        └── Cache fresh → skip API
                │
                ▼
        Python computes metrics from cached games
                │
                ▼
        Dashboard renders visuals
```

**Stack:**
- **Frontend**: Next.js (dashboard, filters, visuals)
- **Backend**: Next.js API routes + Python scripts for computation
- **Data Fetch**: Lichess public API (on-demand, per search)
- **Cache**: PostgreSQL (stores raw games, tracks last fetch time)
- **Computation**: Python (`python-chess`, pandas) — no dbt needed

---

## Key Design Decisions

> [!IMPORTANT]
> **No Airflow.** Scheduling is replaced by on-demand fetching. Any username can be searched — not just a hardcoded list. Airflow's overhead (3 Docker containers, metadata DB) is not justified for this use case.

> [!NOTE]
> **Postgres as a smart cache, not a data warehouse.** Win rates and metrics are always computed fresh in Python at query time from the cached raw games. Only raw game records and fetch metadata are persisted.

> [!NOTE]
> **Constant: `MAX_GAMES_TO_FETCH = 1000`** applied globally to all usernames. This caps API call duration and keeps analysis relevant to recent play.

---

## Cache Behavior

| Scenario | Behavior |
|---|---|
| Username never searched | Full fetch up to `MAX_GAMES_TO_FETCH`, store all |
| Username cached, fetched < 24 hours ago | Use cache, skip API entirely |
| Username cached, fetched > 24 hours ago | Incremental fetch — only games since `last_fetched` timestamp |

**Postgres tables:**

```sql
cached_games         -- one row per game (raw fields)
  username, game_id, color, result, opening_name, eco,
  opening_ply, num_moves, time_control, rated, played_at,
  white_rating, black_rating, accuracy, clock_times

user_cache_meta      -- one row per username
  username, last_fetched (epoch ms), game_count
```

---

## Filters

All filters are applied **after** fetching/caching — they slice the cached dataset for analysis. Filters are exposed in the dashboard UI.

### Prep Context
| Filter | Description | Default |
|---|---|---|
| **Color** | Which side you are playing — analyze opponent as White or Black | Both |
| **Min games per opening** | Minimum sample size to surface an opening recommendation | 10 |

### Data Scope
| Filter | Description | Default |
|---|---|---|
| **Time range** | How far back to include games (30 / 90 / 180 / 365 days / all) | 90 days |
| **Time control** | Bullet / Blitz / Rapid / Classical / All | Blitz |
| **Rated games only** | Exclude casual/unrated games | Yes |

### Game Quality
| Filter | Description | Default |
|---|---|---|
| **Min opponent rating** | Exclude games vs. much weaker opponents (skews win rates) | Current rating − 200 |
| **Max opponent rating** | Exclude games vs. much stronger opponents | No limit |
| **Min game length (moves)** | Exclude very short games (disconnects, early resignations) | 10 moves |
| **Exclude time forfeits** | Exclude losses/wins due to flagging — not opening-related | Yes |
| **Exclude draws** | When computing win rate, ignore drawn games | No |

### Opening Specificity
| Filter | Description | Default |
|---|---|---|
| **Min opening ply depth** | Only count a game as belonging to an opening if theory lasted N+ half-moves | 6 |
| **ECO family** | Restrict to a specific opening family (e.g., only E-codes / King's Indian) | All |

---

## Dashboard & Visuals

### 1. Core Recommendation Card *(primary output)*
- Top 3-5 openings to play against this opponent, ranked by exploitability
- For each: win rate, games played, avg opponent accuracy, confidence indicator (low sample warning)

### 2. Opening Weakness Heatmap
- Grid/treemap of opening families (Sicilian, French, Ruy Lopez, etc.)
- Colored by opponent's win rate — dark red = they lose most here
- Filterable by color side

### 3. ECO Code Breakdown
- Bar chart of most-played openings by ECO code
- Each bar split into win / draw / loss segments
- Shows both repertoire breadth and results per line

### 4. Rating Over Time
- Line chart of opponent's rating history
- Contextualizes whether their current skill reflects their cached games

### 5. Win Rate by Color & Time Control
- 2xN matrix: White/Black vs. Bullet/Blitz/Rapid/Classical
- Instantly shows where they're strongest/weakest

### 6. Recent Form Strip
- Last 20 games shown as a colored strip (green = win, red = loss, grey = draw)
- Shows if they're on a hot streak or tilting

### 7. Time Trouble Collapse Rate
- % of losses that occurred when clock < 30s remaining
- High rate = they're beatable by playing solid and making them think

### 8. Blunder Phase Chart
- Bar chart: where in the game do their blunders occur?
- Opening / Middlegame / Endgame breakdown
- Informs whether to play sharp theory or drag them to a complex endgame

### 9. Opening Depth Chart
- How many moves of theory do they actually play before deviating?
- Low depth = memorizing long lines wastes your prep time

### 10. Performance by Opponent Rating Band
- Win rate bucketed by opponent rating (e.g. +/-0-100, +/-100-200, +/-200+)
- Shows if they punch up or only beat weaker players

---

## Phased Implementation

### Phase 1: Infrastructure
- [ ] Simplify `docker-compose.yml` — remove Airflow containers, keep only Postgres
- [ ] Create `cached_games` and `user_cache_meta` tables in Postgres init SQL
- [ ] Remove dbt project (no longer needed)

### Phase 2: On-Demand Fetch & Cache
- [ ] Refactor `LichessClient` — clean up, confirm `since` param support
- [ ] Write cache check logic: miss / fresh / stale -> incremental fetch
- [ ] Rewrite loader to upsert into `cached_games` (skip duplicates by `game_id`)
- [ ] Update Next.js API route (`/api/analyze`) to orchestrate: check cache -> fetch -> compute -> return

### Phase 3: Computation Engine
- [ ] Write Python metric functions (win rate, blunder phase, time trouble rate, opening depth, etc.)
- [ ] Apply all filters before computing metrics
- [ ] Return structured JSON payload to dashboard

### Phase 4: Dashboard & Visuals
- [ ] Filters UI panel (color, time range, time control, rated only, quality filters)
- [ ] Core recommendation card
- [ ] Opening weakness heatmap
- [ ] ECO breakdown bar chart
- [ ] Recent form strip
- [ ] Remaining visuals (rating trend, blunder phase, time trouble, opening depth, rating band performance)

---

## Verification Plan

### Automated
- Unit test metric functions with known game datasets (assert correct win rates, blunder counts)
- Test cache logic: verify incremental fetch only pulls games after `last_fetched`
- Test filter logic: verify each filter correctly subsets the game list

### Manual
- Search a known GM (e.g., `DrNykterstein`) and verify stats align with their known Lichess profile
- Search a low-volume username (< 10 games) and verify the low-confidence warning appears
- Search the same username twice within 6 hours and verify the second call skips the API
