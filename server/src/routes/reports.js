const express = require('express');
const { query } = require('../db');
const jwt = require('jsonwebtoken');
const router = express.Router();

router.post('/', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  const payload = jwt.verify(token, process.env.JWT_SECRET);

  const { item_id, reason, description } = req.body;
  const { rows: ex } = await query(
    'SELECT id FROM reports WHERE item_id=$1 AND reporter_id=$2',
    [item_id, payload.userId]
  );
  if (ex.length) return res.status(409).json({ error: '이미 신고한 게시물' });

  await query(
    'INSERT INTO reports (item_id, reporter_id, reason, description) VALUES ($1,$2,$3,$4)',
    [item_id, payload.userId, reason, description]
  );
  res.status(201).json({ message: '신고 접수 완료' });
});

module.exports = router;