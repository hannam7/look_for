const { query } = require('../db');
const { emitToUser } = require('../socket/io');

// 알림 저장 + 실시간 전송
const createNotification = async (userId, type, title, body) => {
  try {
    const { rows } = await query(
      'INSERT INTO notifications (user_id, type, title, body) VALUES ($1,$2,$3,$4) RETURNING *',
      [userId, type, title, body]
    );
    emitToUser(userId, 'notification', rows[0]);
    return rows[0];
  } catch (e) {
    console.error('알림 생성 실패:', e.message);
  }
};

module.exports = { createNotification };
