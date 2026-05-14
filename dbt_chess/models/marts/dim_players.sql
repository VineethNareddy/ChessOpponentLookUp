-- =============================================================
-- dim_players: Dimension table for unique players
-- Aggregates global statistics across all their games.
-- =============================================================

with white_games as (
    select
        white_username as username,
        white_rating as rating,
        played_at,
        white_score as score,
        speed
    from {{ ref('stg_games') }}
),

black_games as (
    select
        black_username as username,
        black_rating as rating,
        played_at,
        black_score as score,
        speed
    from {{ ref('stg_games') }}
),

all_games as (
    select * from white_games
    union all
    select * from black_games
),

player_stats as (
    select
        username,
        count(*) as total_games,
        sum(case when score = 1.0 then 1 else 0 end) as wins,
        sum(case when score = 0.5 then 1 else 0 end) as draws,
        sum(case when score = 0.0 then 1 else 0 end) as losses,
        round(avg(score) * 100, 1) as win_rate_pct,
        round(avg(rating), 0) as avg_rating,
        max(rating) as peak_rating,
        min(played_at) as first_game_at,
        max(played_at) as last_game_at,
        
        -- Time control distribution
        sum(case when speed = 'bullet' then 1 else 0 end) as bullet_games,
        sum(case when speed = 'blitz' then 1 else 0 end) as blitz_games,
        sum(case when speed = 'rapid' then 1 else 0 end) as rapid_games,
        sum(case when speed = 'classical' then 1 else 0 end) as classical_games
        
    from all_games
    group by username
)

select
    username,
    total_games,
    wins,
    draws,
    losses,
    win_rate_pct,
    avg_rating::integer as avg_rating,
    peak_rating,
    first_game_at,
    last_game_at,
    bullet_games,
    blitz_games,
    rapid_games,
    classical_games,
    -- Predominant time control
    case
        when greatest(bullet_games, blitz_games, rapid_games, classical_games) = bullet_games then 'bullet'
        when greatest(bullet_games, blitz_games, rapid_games, classical_games) = blitz_games then 'blitz'
        when greatest(bullet_games, blitz_games, rapid_games, classical_games) = rapid_games then 'rapid'
        else 'classical'
    end as preferred_time_control

from player_stats
