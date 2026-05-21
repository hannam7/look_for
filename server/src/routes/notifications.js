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
    'SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',
    [user.userId]
  );
  res.json(rows);
});

router.put('/read-all', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });
  await query('UPDATE notifications SET read=true WHERE user_id=$1', [user.userId]);
  res.json({ message: '모두 읽음 처리' });
});

const createNotification = async (userId, type, title, body) => {
  try {
    await query(
      'INSERT INTO notifications (user_id, type, title, body) VALUES ($1,$2,$3,$4)',
      [userId, type, title, body]
    );
  } catch {}
};

module.exports = { router, createNotification };