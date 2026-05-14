-- =============================================================
-- stg_games: Staging model for raw Lichess games
-- Cleans and casts the raw data, filters invalid records,
-- and converts epoch timestamps to proper timestamps.
-- =============================================================

with source as (
    select * from {{ source('raw', 'games') }}
),

cleaned as (
    select
        id as game_id,
        rated,
        variant,
        speed,
        perf_type,
        
        -- Convert epoch ms to timestamp
        to_timestamp(created_at / 1000.0) as played_at,
        to_timestamp(last_move_at / 1000.0) as ended_at,
        
        -- Duration in seconds
        case 
            when last_move_at is not null and created_at is not null 
            then (last_move_at - created_at) / 1000 
        end as duration_seconds,
        
        status,
        
        -- Player data (lowercase usernames for consistency)
        lower(white_user_id) as white_username,
        white_rating,
        white_rating_diff,
        lower(black_user_id) as black_username,
        black_rating,
        black_rating_diff,
        
        -- Result: normalize to 1.0 / 0.5 / 0.0 from white's perspective
        winner,
        case 
            when winner = 'white' then 1.0
            when winner = 'black' then 0.0
            else 0.5  -- draw
        end as white_score,
        case 
            when winner = 'black' then 1.0
            when winner = 'white' then 0.0
            else 0.5
        end as black_score,
        
        -- Opening
        opening_eco,
        opening_name,
        -- Extract the base opening name (before the colon variation)
        split_part(opening_name, ':', 1) as opening_family,
        opening_ply,
        
        -- Moves
        moves,
        -- Count total moves (half-moves / plies)
        array_length(string_to_array(moves, ' '), 1) as total_plies,
        pgn,
        
        -- Clock
        clock_initial,
        clock_increment,
        clock_total_time,
        
        -- Analysis
        analysis_json,
        case when analysis_json is not null then true else false end as has_analysis,
        
        ingested_at,
        source

    from source
    where 
        -- Filter out invalid records
        id is not null
        and variant = 'standard'  -- focus on standard chess
        and white_user_id is not null
        and black_user_id is not null
)

select * from cleaned
