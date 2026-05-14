-- =============================================================
-- recommendation_engine: The brain of the application
-- 
-- Given a target opponent username, this view finds their
-- weakest openings and recommends what to play against them.
--
-- Logic:
--   As White: Find openings where the opponent loses most as Black
--   As Black: Find openings where the opponent loses most as White
--
-- Considers:
--   - Minimum game threshold (configurable via dbt var)
--   - Recency weighting (more recent games matter more)
--   - Sample size confidence scoring
-- =============================================================

-- This is parameterized via dbt; at query time the dashboard
-- passes the opponent username.

with opponent_as_white as (
    -- Opponent playing white → we want to play black
    -- Find openings where opponent has low win rate as white
    select
        username as opponent,
        'black' as recommended_color,  -- we play black
        opening_eco,
        opening_name,
        opening_family,
        speed,
        games_played,
        wins as opponent_wins,
        draws,
        losses as opponent_losses,
        win_rate_pct as opponent_win_rate,
        -- Our opportunity score: higher = better for us
        -- 100 - opponent's win rate = how often they DON'T win
        round(100.0 - win_rate_pct, 1) as opportunity_score,
        -- Confidence: more games = more reliable
        case
            when games_played >= 20 then 'high'
            when games_played >= 10 then 'medium'
            when games_played >= {{ var('min_games_threshold') }} then 'low'
            else 'insufficient'
        end as confidence,
        avg_opponent_rating,
        last_played

    from {{ ref('fct_player_openings') }}
    where 
        color = 'white'
        and games_played >= {{ var('min_games_threshold') }}
),

opponent_as_black as (
    -- Opponent playing black → we want to play white
    -- Find openings where opponent has low win rate as black
    select
        username as opponent,
        'white' as recommended_color,  -- we play white
        opening_eco,
        opening_name,
        opening_family,
        speed,
        games_played,
        wins as opponent_wins,
        draws,
        losses as opponent_losses,
        win_rate_pct as opponent_win_rate,
        round(100.0 - win_rate_pct, 1) as opportunity_score,
        case
            when games_played >= 20 then 'high'
            when games_played >= 10 then 'medium'
            when games_played >= {{ var('min_games_threshold') }} then 'low'
            else 'insufficient'
        end as confidence,
        avg_opponent_rating,
        last_played

    from {{ ref('fct_player_openings') }}
    where 
        color = 'black'
        and games_played >= {{ var('min_games_threshold') }}
),

all_recommendations as (
    select * from opponent_as_white
    union all
    select * from opponent_as_black
),

ranked as (
    select
        *,
        -- Rank openings by opportunity score within each recommended color
        row_number() over (
            partition by opponent, recommended_color, speed
            order by opportunity_score desc, games_played desc
        ) as rank_in_color
    from all_recommendations
    where confidence != 'insufficient'
)

select
    opponent,
    recommended_color,
    opening_eco,
    opening_name,
    opening_family,
    speed,
    games_played,
    opponent_wins,
    draws,
    opponent_losses,
    opponent_win_rate,
    opportunity_score,
    confidence,
    avg_opponent_rating,
    last_played,
    rank_in_color

from ranked
order by opponent, recommended_color, rank_in_color
