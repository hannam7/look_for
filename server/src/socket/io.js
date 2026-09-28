// Socket.io 인스턴스 보관 (라우트/서비스에서 이벤트 전송용)
let io = null;

module.exports = {
  setIO: (instance) => { io = instance; },
  emitToUser: (userId, event, data) => { if (io) io.to(`user:${userId}`).emit(event, data); },
  emitToRoom: (roomId, event, data) => { if (io) io.to(`room:${roomId}`).emit(event, data); },
};
