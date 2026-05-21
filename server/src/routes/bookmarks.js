const express = require('express');
const { query } = require('../db');
const jwt = require('jsonwebtoken');
const router = express.Router();

const getUser = (req) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
};

router.get('/', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });
  const { rows } = await query(
    `SELECT i.* FROM bookmarks b JOIN items i ON i.id=b.item_id
     WHERE b.user_id=$1 AND i.status!='deleted'
     ORDER BY b.created_at DESC`,
    [user.userId]
  );
  res.json(rows);
});

router.post('/:itemId', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });
  const { rows } = await query(
    'SELECT id FROM bookmarks WHERE user_id=$1 AND item_id=$2',
    [user.userId, req.params.itemId]
  );
  if (rows.length) return res.status(409).json({ error: '이미 저장됨' });
  await query(
    'INSERT INTO bookmarks (user_id, item_id) VALUES ($1,$2)',
    [user.userId, req.params.itemId]
  );
  res.status(201).json({ message: '저장 완료' });
});

router.delete('/:itemId', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });
  await query(
    'DELETE FROM bookmarks WHERE user_id=$1 AND item_id=$2',
    [user.userId, req.params.itemId]
  );
  res.json({ message: '저장 취소' });
});

module.exports = router;