const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../db');
const router = express.Router();

const CATS = ['지갑·카드','전자기기','가방·파우치','열쇠','의류·액세서리','기타'];

// 인기 해시태그
router.get('/hashtags', async (req, res) => {
  const { rows } = await query(
    `SELECT tag, COUNT(*) AS cnt
     FROM items, UNNEST(hashtags) AS tag
     WHERE status='active'
     GROUP BY tag ORDER BY cnt DESC LIMIT 30`
  );
  res.json(rows);
});

// 내 게시물
router.get('/user/mine', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  const jwt = require('jsonwebtoken');
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  const { rows } = await query(
    "SELECT * FROM items WHERE user_id=$1 AND status!='deleted' ORDER BY created_at DESC",
    [payload.userId]
  );
  res.json(rows);
});

// 목록 조회
router.get('/', async (req, res) => {
  const { q, category, hashtag, page = 1, limit = 16 } = req.query;
  const params = [];
  const conditions = ["i.status = 'active'"];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(i.title ILIKE $${params.length} OR i.description ILIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    conditions.push(`i.category = $${params.length}`);
  }
  if (hashtag) {
    params.push(hashtag);
    conditions.push(`$${params.length} = ANY(i.hashtags)`);
  }

  const where = conditions.join(' AND ');
  const offset = (parseInt(page) - 1) * parseInt(limit);
  params.push(parseInt(limit), offset);

  const [{ rows }, { rows: cnt }] = await Promise.all([
    query(
      `SELECT i.*, u.nickname AS finder_nickname
       FROM items i JOIN users u ON u.id=i.user_id
       WHERE ${where}
       ORDER BY i.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    ),
    query(
      `SELECT COUNT(*) FROM items i WHERE ${where}`,
      params.slice(0, -2)
    ),
  ]);
  res.json({ items: rows, total: parseInt(cnt[0].count), page: parseInt(page) });
});

// 상세 조회
router.get('/:id', async (req, res) => {
  const { rows } = await query(
    `SELECT i.*, u.nickname AS finder_nickname, u.id AS finder_id
     FROM items i JOIN users u ON u.id=i.user_id
     WHERE i.id=$1 AND i.status!='deleted'`,
    [req.params.id]
  );
  if (!rows.length)
    return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
  res.json(rows[0]);
});

// 등록
router.post('/',
  body('title').trim().isLength({ min: 2, max: 200 }),
  body('category').isIn(CATS),
  body('found_date').isISO8601(),
  body('location_name').trim().isLength({ min: 2 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: '로그인 필요' });
    const jwt = require('jsonwebtoken');
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const {
      title, description, category, found_date,
      location_name, lat, lng, storage_place,
      images = [], hashtags = []
    } = req.body;

    const { rows } = await query(
      `INSERT INTO items
       (user_id,title,description,category,found_date,
        location_name,lat,lng,storage_place,images,hashtags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [payload.userId, title, description, category, found_date,
       location_name, lat || null, lng || null,
       storage_place, images, hashtags]
    );
    res.status(201).json(rows[0]);
  }
);

// 삭제
router.delete('/:id', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  const jwt = require('jsonwebtoken');
  const payload = jwt.verify(token, process.env.JWT_SECRET);

  const { rows } = await query('SELECT user_id FROM items WHERE id=$1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: '게시물 없음' });
  if (rows[0].user_id !== payload.userId)
    return res.status(403).json({ error: '권한 없음' });

  await query("UPDATE items SET status='deleted' WHERE id=$1", [req.params.id]);
  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;