const express = require('express');
const { body } = require('express-validator');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { matchLostReport } = require('../services/matching');
const router = express.Router();

const CATS = ['지갑·카드', '전자기기', '가방·파우치', '열쇠', '의류·액세서리', '기타'];

router.use(requireAuth);

const normalizeTags = (tags) =>
  Array.isArray(tags)
    ? [...new Set(tags.map((t) => String(t).trim()).filter(Boolean).map((t) => (t.startsWith('#') ? t : '#' + t)))].slice(0, 10)
    : [];

// 매칭된 습득물 조회 SQL
const MATCHED_ITEMS_SQL = `
  SELECT m.score, m.score_detail, i.*, u.nickname AS finder_nickname, u.trust_temp::float AS trust_temp
    FROM matches m
    JOIN items i ON i.id=m.item_id
    JOIN users u ON u.id=i.user_id
   WHERE m.lost_report_id=$1 AND i.status='active'
   ORDER BY m.score DESC, i.created_at DESC
   LIMIT 10`;

// 분실 신고 등록 → 즉시 매칭
router.post('/',
  body('title').trim().isLength({ min: 2, max: 200 }).withMessage('제목은 2~200자로 입력하세요.'),
  body('category').isIn(CATS).withMessage('카테고리를 선택하세요.'),
  body('lost_date').isISO8601().withMessage('분실 날짜가 올바르지 않습니다.'),
  body('location_name').trim().isLength({ min: 2, max: 200 }).withMessage('분실 장소를 입력하세요.'),
  body('lat').optional({ nullable: true }).isFloat({ min: -90, max: 90 }),
  body('lng').optional({ nullable: true }).isFloat({ min: -180, max: 180 }),
  validate,
  async (req, res) => {
    const { title, description, category, lost_date, location_name, lat, lng } = req.body;
    const { rows } = await query(
      `INSERT INTO lost_reports
       (user_id,title,description,category,lost_date,location_name,lat,lng,hashtags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.userId, title, description || null, category, lost_date,
       location_name, lat ?? null, lng ?? null, normalizeTags(req.body.hashtags)]
    );
    await matchLostReport(rows[0]);
    const { rows: matches } = await query(MATCHED_ITEMS_SQL, [rows[0].id]);
    res.status(201).json({ ...rows[0], matches });
  }
);

// 내 분실 신고 목록 (+매칭 개수)
router.get('/mine', async (req, res) => {
  const { rows } = await query(
    `SELECT lr.*,
            (SELECT COUNT(*)::int FROM matches m JOIN items i ON i.id=m.item_id
              WHERE m.lost_report_id=lr.id AND i.status='active') AS match_count,
            (SELECT MAX(m.score) FROM matches m JOIN items i ON i.id=m.item_id
              WHERE m.lost_report_id=lr.id AND i.status='active') AS best_score
       FROM lost_reports lr
      WHERE lr.user_id=$1
      ORDER BY lr.status='open' DESC, lr.created_at DESC`,
    [req.userId]
  );
  res.json(rows);
});

// 매칭 결과 조회 (다시 계산 후 반환)
router.get('/:id/matches', async (req, res) => {
  const { rows } = await query('SELECT * FROM lost_reports WHERE id=$1 AND user_id=$2', [req.params.id, req.userId]);
  if (!rows.length) return res.status(404).json({ error: '분실 신고 없음' });
  if (rows[0].status === 'open') await matchLostReport(rows[0]);
  const { rows: matches } = await query(MATCHED_ITEMS_SQL, [req.params.id]);
  res.json({ report: rows[0], matches });
});

// 분실 신고 종료 (찾았음 / 취소)
router.put('/:id/close', async (req, res) => {
  const { rowCount } = await query(
    "UPDATE lost_reports SET status='closed' WHERE id=$1 AND user_id=$2",
    [req.params.id, req.userId]
  );
  if (!rowCount) return res.status(404).json({ error: '분실 신고 없음' });
  res.json({ message: '분실 신고를 종료했습니다.' });
});

module.exports = router;
