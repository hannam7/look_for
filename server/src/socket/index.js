const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { setIO } = require('./io');

/**
 * Socket.io 실시간 채팅
 *  - 접속 시 JWT 인증 (handshake.auth.token)
 *  - user:{userId} 방 자동 입장 → 알림/채팅목록 갱신 수신
 *  - join_room / leave_room 으로 채팅방 입장 → new_message 수신
 *  - 메시지 저장은 REST(POST /api/chat/rooms/:id/messages)에서 검증 후 브로드캐스트
 */
module.exports = (server, allowedOrigins) => {
  const io = new Server(server, {
    cors: { origin: allowedOrigins(), credentials: true },
  });

  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('join_room', async (roomId, ack) => {
      try {
        const { rows } = await query(
          'SELECT id FROM chat_rooms WHERE id=$1 AND (finder_id=$2 OR loser_id=$2)',
          [roomId, socket.userId]
        );
        if (!rows.length) return ack?.({ ok: false, error: '권한 없음' });
        socket.join(`room:${roomId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: '입장 실패' });
      }
    });

    socket.on('leave_room', (roomId) => socket.leave(`room:${roomId}`));

    // 입력 중 표시
    socket.on('typing', (roomId) => {
      if (socket.rooms.has(`room:${roomId}`))
        socket.to(`room:${roomId}`).emit('typing', { room_id: roomId, user_id: socket.userId });
    });
  });

  setIO(io);
  return io;
};
