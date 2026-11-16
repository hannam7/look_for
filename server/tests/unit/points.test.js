// 포인트 · 신뢰온도 서비스 단위 테스트 (DB는 가짜 객체로 대체)
const { POLICY, applyPoints } = require('../../src/services/points');

const fakeDb = (result = { points: 100, trust_temp: '36.6' }) => {
  const calls = [];
  return { calls, query: jest.fn(async (sql, params) => { calls.push({ sql, params }); return { rows: [result] }; }) };
};

describe('POLICY', () => {
  test('등록 +100P/+0.1°, 반환 +200P/+0.5°, 숨김 -0.5°', () => {
    expect(POLICY.ITEM_REGISTER).toMatchObject({ amount: 100, temp: 0.1 });
    expect(POLICY.ITEM_RETURNED).toMatchObject({ amount: 200, temp: 0.5 });
    expect(POLICY.ITEM_HIDDEN).toMatchObject({ amount: 0, temp: -0.5 });
  });
});

describe('applyPoints', () => {
  test('사용자 갱신 + 내역 기록 2개 쿼리 실행', async () => {
    const db = fakeDb();
    await applyPoints(db, 'u1', POLICY.ITEM_REGISTER, 'item-1');
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.calls[0].sql).toMatch(/UPDATE users/);
    expect(db.calls[1].sql).toMatch(/INSERT INTO point_history/);
    expect(db.calls[1].params).toEqual(['u1', 100, 0.1, '습득물 등록', 'item-1']);
  });
  test('온도 범위 30.0 ~ 42.0 으로 제한', async () => {
    const db = fakeDb();
    await applyPoints(db, 'u1', POLICY.ITEM_RETURNED);
    const [amount, temp, max, min] = db.calls[0].params;
    expect([amount, temp, max, min]).toEqual([200, 0.5, 42.0, 30.0]);
    expect(db.calls[0].sql).toMatch(/LEAST\(\$3, GREATEST\(\$4/);
  });
  test('갱신된 포인트 · 온도 반환', async () => {
    const out = await applyPoints(fakeDb({ points: 300, trust_temp: '37.0' }), 'u1', POLICY.ITEM_RETURNED);
    expect(out).toEqual({ points: 300, trust_temp: '37.0' });
  });
  test('ref_id 없으면 null 기록', async () => {
    const db = fakeDb();
    await applyPoints(db, 'u1', { amount: -200, temp: 0, reason: '사용: 지역 알림 확장' });
    expect(db.calls[1].params[4]).toBeNull();
  });
});
