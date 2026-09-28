const { query } = require('../db');

// 포인트 · 신뢰온도 정책 (서버 단일 기준)
const POLICY = {
  ITEM_REGISTER: { amount: 100, temp: 0.1, reason: '습득물 등록' },
  ITEM_RETURNED: { amount: 200, temp: 0.5, reason: '분실물 반환 완료' },
  ITEM_HIDDEN:   { amount: 0,   temp: -0.5, reason: '신고 누적으로 게시물 숨김' },
};

const TEMP_MIN = 30.0;
const TEMP_MAX = 42.0;

/**
 * 포인트/온도 변경 + 내역 기록
 * @param db  query 함수를 가진 객체 (pool 또는 트랜잭션 client)
 */
const applyPoints = async (db, userId, { amount, temp = 0, reason }, refId = null) => {
  const { rows } = await db.query(
    `UPDATE users
        SET points = points + $1,
            trust_temp = LEAST($3, GREATEST($4, trust_temp + $2)),
            updated_at = NOW()
      WHERE id = $5
      RETURNING points, trust_temp`,
    [amount, temp, TEMP_MAX, TEMP_MIN, userId]
  );
  await db.query(
    `INSERT INTO point_history (user_id, amount, temp_delta, reason, ref_id)
     VALUES ($1,$2,$3,$4,$5)`,
    [userId, amount, temp, reason, refId]
  );
  return rows[0];
};

module.exports = { POLICY, applyPoints, defaultDb: { query } };
