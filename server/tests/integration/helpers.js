// 통합 테스트 공통: 테스트 계정 데이터 정리 (재실행 가능하도록)
const { pool } = require('../../src/db');

const resetUsers = async (phones) => {
  const ids = `(SELECT id FROM users WHERE phone = ANY($1))`;
  await pool.query(`DELETE FROM chat_rooms WHERE finder_id IN ${ids} OR loser_id IN ${ids}`, [phones]);
  await pool.query(`DELETE FROM messages WHERE sender_id IN ${ids}`, [phones]);
  await pool.query(`DELETE FROM reports WHERE reporter_id IN ${ids}`, [phones]);
  await pool.query(`DELETE FROM users WHERE phone = ANY($1)`, [phones]);
};

module.exports = { resetUsers };
