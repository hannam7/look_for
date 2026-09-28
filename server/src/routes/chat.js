const express = require('express');
const { body } = require('express-validator');
const { query, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { POLICY, applyPoints } = require('../services/points');
const { createNotification } = require('../services/notify');
const { emitToRoom, emitToUser } = require('../socket/io');
const router = express.Router();

router.use(requireAuth);

// 스팸 필터 — 외부 링크·연락처·광고 차단 (서버 최종 검증)
const SPAM_PATTERNS = [/https?:\/\//i, /www\./i, /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, /광고/, /홍보/];
const isSpam = (text) => SPAM_PATTERNS.some((re) => re.test(text));

// 채팅방 참여자 확인
const getRoomForUser = async (roomId, userId) => {
  const { rows } = await query(
    'SELECT * FROM chat_rooms WHERE id=$1 AND (finder_id=$2 OR loser_id=$2)',
    [roomId, userId]
  );
  return rows[0];
};

// 채팅방 목록
router.get('/rooms', async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.item_id, r.status, r.created_at, r.finder_id, r.loser_id,
       i.title AS item_title, i.images[1] AS item_image, i.category, i.status AS item_status,
       CASE WHEN r.finder_id=$1 THEN loser.nickname ELSE finder.nickname END AS partner_nickname,
       CASE WHEN r.finder_id=$1 THEN r.loser_id ELSE r.finder_id END AS partner_id,
       CASE WHEN r.finder_id=$1 THEN 'finder' ELSE 'loser' END AS my_role,
       lm.content AS last_message, lm.created_at AS last_message_at,
       (SELECT COUNT(*)::int FROM messages m2
         WHERE m2.room_id=r.id AND m2.sender_id!=$1 AND m2.read_at IS NULL) AS unread_count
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
    [req.userId]
  );
  res.json(rows);
});

// 안 읽은 메시지 총 개수 (FAB 배지)
router.get('/unread-count', async (req, res) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count
       FROM messages m JOIN chat_rooms r ON r.id=m.room_id
      WHERE (r.finder_id=$1 OR r.loser_id=$1) AND m.sender_id!=$1 AND m.read_at IS NULL`,
    [req.userId]
  );
  res.json(rows[0]);
});

// 채팅방 생성 (분실자 → 습득자)
router.post('/rooms',
  body('item_id').isUUID().withMessage('게시물 ID가 올바르지 않습니다.'),
  validate,
  async (req, res) => {
    const { item_id } = req.body;
    const { rows: items } = await query(
      "SELECT id, user_id, title FROM items WHERE id=$1 AND status='active'",
      [item_id]
    );
    if (!items.length) return res.status(404).json({ error: '게시물 없음' });
    if (items[0].user_id === req.userId)
      return res.status(400).json({ error: '본인 게시물에는 채팅할 수 없습니다.' });

    const { rows: existing } = await query(
      'SELECT id FROM chat_rooms WHERE item_id=$1 AND loser_id=$2',
      [item_id, req.userId]
    );
    if (existing.length) return res.json({ room_id: existing[0].id, existing: true });

    const { rows } = await query(
      'INSERT INTO chat_rooms (item_id, finder_id, loser_id) VALUES ($1,$2,$3) RETURNING id',
      [item_id, items[0].user_id, req.userId]
    );
    await query(
      `INSERT INTO messages (room_id, sender_id, content, type)
       VALUES ($1,$2,'잃어버리지마를 통해 연결된 채팅입니다.','system')`,
      [rows[0].id, req.userId]
    );
    await createNotification(
      items[0].user_id, 'chat',
      '💬 새 채팅 요청',
      `"${items[0].title}" 게시물에 대한 문의가 도착했어요.`
    );
    emitToUser(items[0].user_id, 'chat_update', { room_id: rows[0].id });
    res.status(201).json({ room_id: rows[0].id, existing: false });
  }
);

// 메시지 조회 (+읽음 처리)
router.get('/rooms/:roomId/messages', async (req, res) => {
  const room = await getRoomForUser(req.params.roomId, req.userId);
  if (!room) return res.status(403).json({ error: '권한 없음' });

  const { rows } = await query(
    `SELECT m.*, u.nickname AS sender_nickname
       FROM messages m JOIN users u ON u.id=m.sender_id
      WHERE m.room_id=$1 ORDER BY m.created_at ASC`,
    [req.params.roomId]
  );
  const { rowCount } = await query(
    'UPDATE messages SET read_at=NOW() WHERE room_id=$1 AND sender_id!=$2 AND read_at IS NULL',
    [req.params.roomId, req.userId]
  );
  if (rowCount) emitToRoom(req.params.roomId, 'messages_read', { room_id: req.params.roomId, reader_id: req.userId });
  res.json(rows);
});

// 메시지 전송 (+실시간 브로드캐스트)
router.post('/rooms/:roomId/messages',
  body('content').trim().isLength({ min: 1, max: 200 }).withMessage('메시지는 1~200자로 입력하세요.'),
  validate,
  async (req, res) => {
    const room = await getRoomForUser(req.params.roomId, req.userId);
    if (!room) return res.status(403).json({ error: '권한 없음' });
    if (room.status !== 'open') return res.status(400).json({ error: '종료된 채팅방입니다.' });

    const { content } = req.body;
    if (isSpam(content))
      return res.status(400).json({ error: '개인 연락처나 외부 링크는 공유할 수 없습니다.' });

    const { rows } = await query(
      `INSERT INTO messages (room_id, sender_id, content, type)
       VALUES ($1, $2, $3, 'text')
       RETURNING *, (SELECT nickname FROM users WHERE id=$2) AS sender_nickname`,
      [req.params.roomId, req.userId, content]
    );
    const partnerId = room.finder_id === req.userId ? room.loser_id : room.finder_id;
    emitToRoom(req.params.roomId, 'new_message', rows[0]);
    emitToUser(partnerId, 'chat_update', { room_id: req.params.roomId });
    res.status(201).json(rows[0]);
  }
);

// 케이스 해결 — 물건을 돌려받은 분실자만 확정 가능, 습득자에게 보상
router.post('/rooms/:roomId/resolve', async (req, res) => {
  const room = await getRoomForUser(req.params.roomId, req.userId);
  if (!room) return res.status(403).json({ error: '권한 없음' });
  if (room.loser_id !== req.userId)
    return res.status(403).json({ error: '물건을 돌려받은 분실자만 수령 확인할 수 있습니다.' });
  if (room.status === 'resolved') return res.status(409).json({ error: '이미 해결된 케이스입니다.' });

  const finder = await withTransaction(async (client) => {
    await client.query("UPDATE chat_rooms SET status='resolved', resolved_at=NOW() WHERE id=$1", [room.id]);
    await client.query("UPDATE items SET status='resolved', updated_at=NOW() WHERE id=$1", [room.item_id]);
    // 같은 물건의 다른 채팅방은 종료
    await client.query("UPDATE chat_rooms SET status='closed' WHERE item_id=$1 AND id<>$2 AND status='open'", [room.item_id, room.id]);
    await client.query(
      `INSERT INTO messages (room_id, sender_id, content, type)
       VALUES ($1,$2,'✅ 분실자가 수령을 확인했습니다. 케이스가 해결되었어요!','system')`,
      [room.id, req.userId]
    );
    // 분실 신고가 있었다면 종료
    await client.query(
      `UPDATE lost_reports SET status='closed'
        WHERE user_id=$1 AND status='open'
          AND id IN (SELECT lost_report_id FROM matches WHERE item_id=$2)`,
      [req.userId, room.item_id]
    );
    return applyPoints(client, room.finder_id, POLICY.ITEM_RETURNED, room.item_id);
  });

  await createNotification(
    room.finder_id, 'resolved',
    '🎉 반환 완료!',
    `분실자가 수령을 확인했어요. +${POLICY.ITEM_RETURNED.amount}P, 신뢰온도 +${POLICY.ITEM_RETURNED.temp}°`
  );
  emitToRoom(room.id, 'room_resolved', { room_id: room.id });
  res.json({ message: '해결 완료', finder_reward: POLICY.ITEM_RETURNED, finder });
});

module.exports = router;
