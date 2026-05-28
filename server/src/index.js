require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');

const app    = express();
const server = http.createServer(app);

app.use(cors({
  origin: (origin, callback) => {
    const allowed = (process.env.CLIENT_URL || 'http://localhost:5173').split(',');
    if (!origin || allowed.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS 차단: ' + origin));
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 라우터 연결
const authRouter      = require('./routes/auth');
const itemsRouter     = require('./routes/items');
const chatRouter      = require('./routes/chat');
const uploadRouter    = require('./routes/upload');
const reportsRouter   = require('./routes/reports');
const bookmarksRouter = require('./routes/bookmarks');
const { router: notificationsRouter } = require('./routes/notifications');

app.use('/api/auth',          authRouter);
app.use('/api/items',         itemsRouter);
app.use('/api/chat',          chatRouter);
app.use('/api/upload',        uploadRouter);
app.use('/api/reports',       reportsRouter);
app.use('/api/bookmarks',     bookmarksRouter);
app.use('/api/notifications', notificationsRouter);

// 헬스 체크
app.get('/health', (_, res) =>
  res.json({ status: 'ok', project: 'look_for', time: new Date() })
);

// 404
app.use((req, res) =>
  res.status(404).json({ error: `경로 없음: ${req.path}` })
);

// 에러 핸들러
app.use((err, req, res, _next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ error: err.message || '서버 오류' });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Look For 서버: http://localhost:${PORT}`);
  console.log(`   DB: ${process.env.DATABASE_URL ? '✅ 연결됨' : '❌ DATABASE_URL 없음'}`);
});