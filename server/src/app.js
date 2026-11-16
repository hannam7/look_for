require('express-async-errors'); // async 라우트 에러를 에러 핸들러로 전달
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
const { LOCAL_DIR } = require('./routes/upload');

const allowedOrigins = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim());

const app = express();
app.set('trust proxy', 1); // Railway 등 프록시 뒤에서 실제 IP 인식 (rate limit 용)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins().includes(origin)) callback(null, true);
    else callback(Object.assign(new Error('CORS 차단: ' + origin), { status: 403 }));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// 인증번호 발송 요청 제한
//  - 같은 번호: 1분 5회
//  - 같은 IP: 1분 60회 (학교 와이파이처럼 여러 명이 같은 IP를 써도 로그인 가능)
const tooMany = { error: '요청이 너무 많습니다. 잠시 후 다시 시도하세요.' };
app.use('/api/auth/send-code',
  rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: tooMany }),
  rateLimit({
    windowMs: 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, message: tooMany,
    keyGenerator: (req) => `phone:${String(req.body?.phone || '').replace(/\D/g, '')}`,
  })
);

// 로컬 업로드 이미지 (Supabase 미사용 시)
app.use('/uploads', express.static(LOCAL_DIR));

// API 문서
app.get('/api-docs.json', (_, res) => res.json(openapi));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: '잃어버리지마 API' }));

// 라우터
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/items',         require('./routes/items'));
app.use('/api/lost-reports',  require('./routes/lostReports'));
app.use('/api/chat',          require('./routes/chat'));
app.use('/api/upload',        require('./routes/upload'));
app.use('/api/reports',       require('./routes/reports'));
app.use('/api/bookmarks',     require('./routes/bookmarks'));
app.use('/api/notifications', require('./routes/notifications').router);
app.use('/api/points',        require('./routes/points'));
app.use('/api/stats',         require('./routes/stats'));

// 헬스 체크
app.get('/health', (_, res) => res.json({ status: 'ok', project: 'look_for', time: new Date() }));

// 404
app.use((req, res) => res.status(404).json({ error: `경로 없음: ${req.path}` }));

// 에러 핸들러
app.use((err, req, res, _next) => {
  if (err.code === '22P02') return res.status(400).json({ error: '잘못된 ID 형식입니다.' });   // invalid uuid
  if (err.code === '23503') return res.status(400).json({ error: '참조 대상이 존재하지 않습니다.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: '파일은 5MB 이하만 가능합니다.' });
  if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE')
    return res.status(400).json({ error: '사진은 최대 5장입니다.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON 형식 오류' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? '서버 오류가 발생했습니다.' : err.message });
});

module.exports = { app, allowedOrigins };
