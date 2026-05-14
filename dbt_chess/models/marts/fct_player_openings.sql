-- =============================================================
-- fct_player_openings: Fact table for player-opening combinations
-- Tracks how each player performs with each opening as both
-- white and black. This is the core table powering the
-- recommendation engine.
-- =============================================================

with white_opening_stats as (
    select
        white_username as username,
        'white' as color,
        opening_eco,
        opening_name,
        opening_family,
        speed,
        
        count(*) as games_played,
        sum(case when white_score = 1.0 then 1 else 0 end) as wins,
        sum(case when white_score = 0.5 then 1 else 0 end) as draws,
        sum(case when white_score = 0.0 then 1 else 0 end) as losses,
        round(avg(white_score) * 100, 1) as win_rate_pct,
        round(avg(white_rating), 0) as avg_player_rating,
        round(avg(black_rating), 0) as avg_opponent_rating,
        round(avg(total_plies), 0) as avg_game_length_plies,
        min(played_at) as first_played,
        max(played_at) as last_played

    from {{ ref('stg_games') }}
    where opening_eco is not null
    group by white_username, opening_eco, opening_name, opening_family, speed
),

black_opening_stats as (
    select
        black_username as username,
        'black' as color,
        opening_eco,
        opening_name,
        opening_family,
        speed,
        
        count(*) as games_played,
        sum(case when black_score = 1.0 then 1 else 0 end) as wins,
        sum(case when black_score = 0.5 then 1 else 0 end) as draws,
        sum(case when black_score = 0.0 then 1 else 0 end) as losses,
        round(avg(black_score) * 100, 1) as win_rate_pct,
        round(avg(black_rating), 0) as avg_player_rating,
        round(avg(white_rating), 0) as avg_opponent_rating,
        round(avg(total_plies), 0) as avg_game_length_plies,
        min(played_at) as first_played,
        max(played_at) as last_played

    from {{ ref('stg_games') }}
    where opening_eco is not null
    group by black_username, opening_eco, opening_name, opening_family, speed
),

combined as (
    select * from white_opening_stats
    union all
    select * from black_opening_stats
)

select
    username,
    color,
    opening_eco,
    opening_name,
    opening_family,
    speed,
    games_played,
    wins,
    draws,
    losses,
    win_rate_pct,
    avg_player_rating::integer as avg_player_rating,
    avg_opponent_rating::integer as avg_opponent_rating,
    avg_game_length_plies::integer as avg_game_length_plies,
    first_played,
    last_played

from combined
