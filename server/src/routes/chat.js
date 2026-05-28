const express = require('express');
const { query } = require('../db');
const jwt = require('jsonwebtoken');
const router = express.Router();

const getUser = (req) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
};

// 채팅방 목록
router.get('/rooms', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });

  const { rows } = await query(
    `SELECT r.id, r.item_id, r.status, r.created_at,
       i.title AS item_title, i.images[1] AS item_image, i.category,
       CASE WHEN r.finder_id=$1 THEN loser.nickname ELSE finder.nickname END AS partner_nickname,
       CASE WHEN r.finder_id=$1 THEN r.loser_id ELSE r.finder_id END AS partner_id,
       lm.content AS last_message, lm.created_at AS last_message_at,
       (SELECT COUNT(*) FROM messages m2
        WHERE m2.room_id=r.id AND m2.sender_id!=$1 AND m2.read_at IS NULL
       ) AS unread_count
     FROM chat_rooms r
     JOIN items i ON i.id=r.item_id
     JOIN users finder ON finder.id=r.finder_id
     JOIN users loser  ON loser.id=r.loser_id
     LEFT JOIN LATERAL (
       SELECT content, created_at FROM messages
       WHERE room_id=r.id ORDER BY created_at DESC LIMIT 1
     ) lm ON true
     WHERE r.finder_id=$1 OR r.loser_id=$1
     ORDER BY COALESCE(lm.created_at, r.created_at) DESC`,
    [user.userId]
  );
  res.json(rows);
});

// 채팅방 생성
router.post('/rooms', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });

  const { item_id } = req.body;
  const { rows: items } = await query(
    "SELECT id, user_id FROM items WHERE id=$1 AND status='active'",
    [item_id]
  );
  if (!items.length) return res.status(404).json({ error: '게시물 없음' });
  if (items[0].user_id === user.userId)
    return res.status(400).json({ error: '본인 게시물' });

  const { rows: existing } = await query(
    'SELECT id FROM chat_rooms WHERE item_id=$1 AND loser_id=$2',
    [item_id, user.userId]
  );
  if (existing.length)
    return res.json({ room_id: existing[0].id, existing: true });

  const { rows } = await query(
    'INSERT INTO chat_rooms (item_id, finder_id, loser_id) VALUES ($1,$2,$3) RETURNING id',
    [item_id, items[0].user_id, user.userId]
  );
  await query(
    `INSERT INTO messages (room_id, sender_id, content, type)
     VALUES ($1,$2,'Look For를 통해 연결된 채팅입니다.','system')`,
    [rows[0].id, user.userId]
  );
  res.status(201).json({ room_id: rows[0].id, existing: false });
});

// 메시지 조회
router.get('/rooms/:roomId/messages', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });

  const { rows: room } = await query(
    'SELECT * FROM chat_rooms WHERE id=$1 AND (finder_id=$2 OR loser_id=$2)',
    [req.params.roomId, user.userId]
  );
  if (!room.length) return res.status(403).json({ error: '권한 없음' });

  const { rows } = await query(
    `SELECT m.*, u.nickname AS sender_nickname
     FROM messages m JOIN users u ON u.id=m.sender_id
     WHERE m.room_id=$1 ORDER BY m.created_at ASC`,
    [req.params.roomId]
  );
  await query(
    'UPDATE messages SET read_at=NOW() WHERE room_id=$1 AND sender_id!=$2 AND read_at IS NULL',
    [req.params.roomId, user.userId]
  );
  res.json(rows);
});

// 케이스 해결
router.post('/rooms/:roomId/resolve', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: '로그인 필요' });

  const { rows: room } = await query(
    'SELECT * FROM chat_rooms WHERE id=$1 AND (finder_id=$2 OR loser_id=$2)',
    [req.params.roomId, user.userId]
  );
  if (!room.length) return res.status(403).json({ error: '권한 없음' });

  await query("UPDATE chat_rooms SET status='resolved' WHERE id=$1", [req.params.roomId]);
  await query("UPDATE items SET status='resolved' WHERE id=$1", [room[0].item_id]);
  res.json({ message: '해결 완료' });
});

// 메시지 전송
router.post('/rooms/:roomId/messages', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  const jwt = require('jsonwebtoken');
  const payload = jwt.verify(token, process.env.JWT_SECRET);

  const { rows: room } = await query(
    'SELECT * FROM chat_rooms WHERE id=$1 AND (finder_id=$2 OR loser_id=$2)',
    [req.params.roomId, payload.userId]
  );
  if (!room.length) return res.status(403).json({ error: '권한 없음' });

  // 스팸 필터
  const { content } = req.body;
  if (!content || content.trim().length === 0)
    return res.status(400).json({ error: '내용을 입력하세요.' });
  if (content.length > 200)
    return res.status(400).json({ error: '200자 이내로 입력하세요.' });

  const spamWords = ['http://', 'https://', 'www.', '010-', '광고', '홍보'];
  if (spamWords.some(w => content.includes(w)))
    return res.status(400).json({ error: '허용되지 않는 내용입니다.' });

  const { rows } = await query(
    `INSERT INTO messages (room_id, sender_id, content, type)
     VALUES ($1, $2, $3, 'text')
     RETURNING *`,
    [req.params.roomId, payload.userId, content.trim()]
  );
  res.status(201).json(rows[0]);
});

module.exports = router;