const jwt = require('jsonwebtoken');

const decode = (req) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
};

// 로그인 필수 — req.userId 설정
const requireAuth = (req, res, next) => {
  const payload = decode(req);
  if (!payload) return res.status(401).json({ error: '로그인이 필요합니다.' });
  req.userId = payload.userId;
  next();
};

// 로그인 선택 — 토큰이 있으면 req.userId 설정
const optionalAuth = (req, _res, next) => {
  const payload = decode(req);
  if (payload) req.userId = payload.userId;
  next();
};

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });

module.exports = { requireAuth, optionalAuth, signToken };
