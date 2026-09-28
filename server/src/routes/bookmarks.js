const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.use(requireAuth);

// 저장한 게시물 목록
router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT i.*, TRUE AS is_bookmarked FROM bookmarks b JOIN items i ON i.id=b.item_id
      WHERE b.user_id=$1 AND i.status NOT IN ('deleted','hidden')
      ORDER BY b.created_at DESC`,
    [req.userId]
  );
  res.json(rows);
});

// 저장
router.post('/:itemId', async (req, res) => {
  const { rows: item } = await query(
    "SELECT id FROM items WHERE id=$1 AND status NOT IN ('deleted','hidden')",
    [req.params.itemId]
  );
  if (!item.length) return res.status(404).json({ error: '게시물 없음' });
  const { rowCount } = await query(
    'INSERT INTO bookmarks (user_id, item_id) VALUES ($1,$2) ON CONFLICT (user_id, item_id) DO NOTHING',
    [req.userId, req.params.itemId]
  );
  if (!rowCount) return res.status(409).json({ error: '이미 저장됨' });
  res.status(201).json({ message: '저장 완료' });
});

// 저장 취소
router.delete('/:itemId', async (req, res) => {
  await query('DELETE FROM bookmarks WHERE user_id=$1 AND item_id=$2', [req.userId, req.params.itemId]);
  res.json({ message: '저장 취소' });
});

module.exports = router;
