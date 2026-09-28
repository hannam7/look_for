const { Pool } = require('pg');
const { createClient } = require('@supabase/supabase-js');

// DB_SSL=true/false 로 직접 지정 가능 (미지정 시 production 에서만 SSL)
const useSSL = process.env.DB_SSL
  ? process.env.DB_SSL === 'true'
  : process.env.NODE_ENV === 'production';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSSL ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => console.error('DB Pool error:', err));

// Supabase Storage (이미지 업로드용) — 로컬(Docker) 환경에서는 없을 수 있음
const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY
  ? createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
  : null;

const query = (text, params) => pool.query(text, params);

// 트랜잭션 헬퍼
const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
};

module.exports = { pool, supabase, query, withTransaction };
