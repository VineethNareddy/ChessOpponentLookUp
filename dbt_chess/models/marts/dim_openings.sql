-- =============================================================
-- dim_openings: Dimension table for unique openings
-- Catalogs all openings seen in the data with global stats.
-- =============================================================

with opening_stats as (
    select
        opening_eco,
        opening_name,
        opening_family,
        opening_ply,
        
        count(*) as total_games,
        
        -- Global win rates from white's perspective
        round(avg(white_score) * 100, 1) as white_win_rate_pct,
        round(avg(black_score) * 100, 1) as black_win_rate_pct,
        round(avg(case when winner is null then 1.0 else 0.0 end) * 100, 1) as draw_rate_pct,
        
        -- Average rating of players using this opening
        round(avg(white_rating + black_rating) / 2.0, 0) as avg_game_rating,
        
        -- Speed distribution
        sum(case when speed = 'bullet' then 1 else 0 end) as bullet_games,
        sum(case when speed = 'blitz' then 1 else 0 end) as blitz_games,
        sum(case when speed = 'rapid' then 1 else 0 end) as rapid_games,
        sum(case when speed = 'classical' then 1 else 0 end) as classical_games

    from {{ ref('stg_games') }}
    where opening_eco is not null
    group by opening_eco, opening_name, opening_family, opening_ply
)

select
    opening_eco,
    opening_name,
    opening_family,
    opening_ply,
    total_games,
    white_win_rate_pct,
    black_win_rate_pct,
    draw_rate_pct,
    avg_game_rating::integer as avg_game_rating,
    bullet_games,
    blitz_games,
    rapid_games,
    classical_games

from opening_stats
