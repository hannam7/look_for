const express = require('express');
const { body } = require('express-validator');
const { query, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { applyPoints } = require('../services/points');
const router = express.Router();

// 포인트 사용처 (서버 기준 가격표)
const SHOP = {
  '게시물 상단 노출': 300,
  '신뢰 인증 뱃지': 500,
  '지역 알림 확장': 200,
  '커피 쿠폰 교환': 1000,
};

router.get('/shop', (_, res) => res.json(Object.entries(SHOP).map(([name, cost]) => ({ name, cost }))));

// 내 포인트 · 온도 · 내역
router.get('/', requireAuth, async (req, res) => {
  const [{ rows: u }, { rows: history }] = await Promise.all([
    query('SELECT points, trust_temp::float AS trust_temp FROM users WHERE id=$1', [req.userId]),
    query('SELECT * FROM point_history WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30', [req.userId]),
  ]);
  if (!u.length) return res.status(404).json({ error: '사용자 없음' });
  res.json({ ...u[0], history });
});

// 포인트 사용
router.post('/use', requireAuth,
  body('name').isIn(Object.keys(SHOP)).withMessage('존재하지 않는 항목입니다.'),
  validate,
  async (req, res) => {
    const cost = SHOP[req.body.name];
    const result = await withTransaction(async (client) => {
      // 동시 요청 방지를 위해 행 잠금
      const { rows } = await client.query('SELECT points FROM users WHERE id=$1 FOR UPDATE', [req.userId]);
      if (!rows.length || rows[0].points < cost) return null;
      return applyPoints(client, req.userId, { amount: -cost, temp: 0, reason: `사용: ${req.body.name}` });
    });
    if (!result) return res.status(400).json({ error: `포인트가 부족합니다. (${cost}P 필요)` });
    res.json({ message: `${req.body.name} 사용 완료`, ...result });
  }
);

module.exports = router;
