const express = require('express');
const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { createNotification } = require('../services/notify');
const router = express.Router();

router.use(requireAuth);

// 알림 목록 (최근 50개 + 안 읽은 개수)
router.get('/', async (req, res) => {
  const [{ rows }, { rows: cnt }] = await Promise.all([
    query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.userId]),
    query('SELECT COUNT(*)::int AS count FROM notifications WHERE user_id=$1 AND read=false', [req.userId]),
  ]);
  res.json({ notifications: rows, unread: cnt[0].count });
});

// 모두 읽음
router.put('/read-all', async (req, res) => {
  await query('UPDATE notifications SET read=true WHERE user_id=$1 AND read=false', [req.userId]);
  res.json({ message: '모두 읽음 처리' });
});

// 하나 읽음
router.put('/:id/read', async (req, res) => {
  const { rowCount } = await query(
    'UPDATE notifications SET read=true WHERE id=$1 AND user_id=$2',
    [req.params.id, req.userId]
  );
  if (!rowCount) return res.status(404).json({ error: '알림 없음' });
  res.json({ message: '읽음 처리' });
});

// 기존 import 호환 유지
module.exports = { router, createNotification };
