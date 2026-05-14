import { Pool } from "pg";

// Create a singleton connection pool
let pool;

function getPool() {
  if (!pool) {
    pool = new Pool({
      host: process.env.POSTGRES_HOST || "localhost",
      port: parseInt(process.env.POSTGRES_PORT || "5432"),
      database: process.env.POSTGRES_DB || "chess_analytics",
      user: process.env.POSTGRES_USER || "chess_admin",
      password: process.env.POSTGRES_PASSWORD || "chess_pipeline_2024",
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export async function query(text, params) {
  const pool = getPool();
  const result = await pool.query(text, params);
  return result;
}

export default getPool;
