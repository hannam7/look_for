require('dotenv').config();
const http = require('http');
const { app, allowedOrigins } = require('./app');
const initSocket = require('./socket');
const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

const server = http.createServer(app);
initSocket(server, allowedOrigins);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 잃어버리지마 서버: http://localhost:${PORT}`);
  console.log(`   API 문서: http://localhost:${PORT}/api-docs`);
  console.log(`   DB: ${process.env.DATABASE_URL ? '✅ 설정됨' : '❌ DATABASE_URL 없음'}`);
  ensureSchema();
});

// 시작할 때 schema.sql 적용 (IF NOT EXISTS라 여러 번 실행해도 안전)
//   배포만 해도 새 컬럼이 운영 DB에 반영됨. 실패해도 서버는 계속 동작
async function ensureSchema() {
  if (!process.env.DATABASE_URL) return;
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));
    console.log('   스키마: ✅ 최신 상태');
  } catch (e) {
    console.error('   스키마 적용 실패:', e.message);
  }
}
