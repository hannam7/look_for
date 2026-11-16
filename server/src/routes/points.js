const express = require('express');
const { body } = require('express-validator');
const { query, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { applyPoints } = require('../services/points');
const router = express.Router();

// 포인트 사용처 (서버 기준 가격표)
//   available=false 항목은 화면에 '준비 중'으로만 표시하고 포인트를 차감하지 않음
const SHOP = {
  '게시물 상단 노출': { cost: 300, available: true },
  '신뢰 인증 뱃지':  { cost: 500, available: true },
  '지역 알림 확장':  { cost: 200, available: false },
  '커피 쿠폰 교환':  { cost: 1000, available: false },
};
const BOOST_DAYS = 7;

router.get('/shop', (_, res) => res.json(Object.entries(SHOP).map(([name, v]) => ({ name, ...v }))));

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
//   게시물 상단 노출: 내 보관 중 게시물을 7일간 목록 맨 위에 표시 (item_id 필요, 사용 중이면 기간 연장)
//   신뢰 인증 뱃지: 닉네임 옆에 ✅ 표시 (한 번만 구매)
router.post('/use', requireAuth,
  body('name').isIn(Object.keys(SHOP)).withMessage('존재하지 않는 항목입니다.'),
  body('item_id').optional().isUUID().withMessage('잘못된 게시물입니다.'),
  validate,
  async (req, res) => {
    const { name, item_id } = req.body;
    const { cost, available } = SHOP[name];
    if (!available) return res.status(400).json({ error: `${name}은(는) 준비 중인 기능입니다.` });
    if (name === '게시물 상단 노출' && !item_id) return res.status(400).json({ error: '상단에 노출할 게시물을 선택하세요.' });

    const result = await withTransaction(async (client) => {
      // 동시 요청 방지를 위해 행 잠금
      const { rows } = await client.query('SELECT points, has_badge FROM users WHERE id=$1 FOR UPDATE', [req.userId]);
      if (!rows.length) return { status: 404, error: '사용자 없음' };
      if (name === '신뢰 인증 뱃지' && rows[0].has_badge) return { status: 409, error: '이미 신뢰 인증 뱃지를 보유하고 있습니다.' };
      if (rows[0].points < cost) return { status: 400, error: `포인트가 부족합니다. (${cost}P 필요)` };

      let extra = {};
      if (name === '게시물 상단 노출') {
        const { rows: it } = await client.query(
          `UPDATE items
              SET boosted_until = GREATEST(COALESCE(boosted_until, NOW()), NOW()) + INTERVAL '${BOOST_DAYS} days'
            WHERE id=$1 AND user_id=$2 AND status='active'
          RETURNING id, title, boosted_until`,
          [item_id, req.userId]
        );
        if (!it.length) return { status: 400, error: '보관 중인 내 게시물만 상단에 노출할 수 있습니다.' };
        extra = { item: it[0] };
      } else if (name === '신뢰 인증 뱃지') {
        await client.query('UPDATE users SET has_badge=true WHERE id=$1', [req.userId]);
        extra = { has_badge: true };
      }
      const pts = await applyPoints(client, req.userId, { amount: -cost, temp: 0, reason: `사용: ${name}` }, extra.item ? extra.item.id : null);
      return { ...pts, ...extra };
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({ message: `${name} 사용 완료`, ...result });
  }
);

module.exports = router;
