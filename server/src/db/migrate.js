require('dotenv').config();
const { pool } = require('./index');
const fs = require('fs');
const path = require('path');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('🗄  DB 마이그레이션 시작...');
    const sql = fs.readFileSync(
      path.join(__dirname, 'schema.sql'), 'utf8'
    );
    await client.query(sql);
    console.log('✅ 마이그레이션 완료!');
  } catch (err) {
    console.error('❌ 실패:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
migrate();