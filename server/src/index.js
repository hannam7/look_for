require('dotenv').config();
const http = require('http');
const { app, allowedOrigins } = require('./app');
const initSocket = require('./socket');

const server = http.createServer(app);
initSocket(server, allowedOrigins);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 잃어버리지마 서버: http://localhost:${PORT}`);
  console.log(`   API 문서: http://localhost:${PORT}/api-docs`);
  console.log(`   DB: ${process.env.DATABASE_URL ? '✅ 설정됨' : '❌ DATABASE_URL 없음'}`);
});
