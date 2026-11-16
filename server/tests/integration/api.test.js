// API 통합 테스트 — 테스트 전용 DB 필요 (.env.test 의 DATABASE_URL, 운영 DB 사용 금지)
// 실행 전: npm run migrate
require('dotenv').config({ path: process.env.DOTENV || '.env.test' });
const request = require('supertest');
const { app } = require('../../src/app');
const { pool } = require('../../src/db');
const { resetUsers } = require('./helpers');

const PHONE_A = '01099990001'; // 습득자
const PHONE_B = '01099990002'; // 분실자
const PHONE_C = '01099990003';
const PHONE_D = '01099990004';

const login = async (phone) => {
  const sent = await request(app).post('/api/auth/send-code').send({ phone });
  const res = await request(app).post('/api/auth/verify-code').send({ phone, code: sent.body.code });
  return { token: res.body.token, user: res.body.user };
};
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const today = new Date().toISOString().slice(0, 10);

let A, B, C, D, itemId, roomId, lostId;

beforeAll(async () => {
  await resetUsers([PHONE_A, PHONE_B, PHONE_C, PHONE_D]);
  A = await login(PHONE_A);
  B = await login(PHONE_B);
  C = await login(PHONE_C);
  D = await login(PHONE_D);
});

afterAll(async () => { await pool.end(); });

describe('인증', () => {
  test('잘못된 번호는 400', async () => {
    const res = await request(app).post('/api/auth/send-code').send({ phone: '123' });
    expect(res.status).toBe(400);
  });
  test('로그인 후 /me 에 포인트·온도 포함', async () => {
    const res = await request(app).get('/api/auth/me').set(bearer(A.token));
    expect(res.status).toBe(200);
    expect(res.body.points).toBe(0);
    expect(Number(res.body.trust_temp)).toBe(36.5);
  });
  test('잘못된 토큰은 401 (서버가 멈추지 않음)', async () => {
    const res = await request(app).post('/api/items').set(bearer('broken')).send({});
    expect(res.status).toBe(401);
  });
  test('닉네임 설정', async () => {
    const res = await request(app).put('/api/auth/nickname').set(bearer(A.token)).send({ nickname: '테스트습득자' });
    expect(res.body.nickname).toBe('테스트습득자');
  });
});

describe('분실 신고 → 습득물 등록 → 자동 매칭', () => {
  test('분실 신고 등록 (아직 매칭 없음)', async () => {
    const res = await request(app).post('/api/lost-reports').set(bearer(B.token)).send({
      title: '남색 카드지갑 잃어버렸어요', category: '지갑·카드', lost_date: today,
      location_name: '테스트역', lat: 37.5, lng: 127.0, hashtags: ['#카드지갑', '#남색'],
    });
    expect(res.status).toBe(201);
    lostId = res.body.id;
  });

  test('습득물 등록 시 +100P 및 매칭 알림', async () => {
    const res = await request(app).post('/api/items').set(bearer(A.token)).send({
      title: '남색 카드지갑', description: '테스트역 벤치', category: '지갑·카드',
      found_date: today, location_name: '테스트역 3번 출구', lat: 37.5005, lng: 127.0005,
      hashtags: ['카드지갑', '#남색'],
    });
    expect(res.status).toBe(201);
    expect(res.body.hashtags).toEqual(['#카드지갑', '#남색']);
    expect(res.body.user.points).toBe(100);
    expect(res.body.matched).toBeGreaterThanOrEqual(1);
    itemId = res.body.id;

    const noti = await request(app).get('/api/notifications').set(bearer(B.token));
    expect(noti.body.notifications.some((n) => n.type === 'match')).toBe(true);
  });

  test('매칭 결과 조회', async () => {
    const res = await request(app).get(`/api/lost-reports/${lostId}/matches`).set(bearer(B.token));
    expect(res.status).toBe(200);
    expect(res.body.matches[0].id).toBe(itemId);
    expect(res.body.matches[0].score).toBeGreaterThanOrEqual(50);
  });

  test('필수값 누락 시 400', async () => {
    const res = await request(app).post('/api/items').set(bearer(A.token)).send({ title: 'x' });
    expect(res.status).toBe(400);
  });
});

describe('게시물', () => {
  test('목록 · 거리순 정렬', async () => {
    const res = await request(app).get('/api/items').query({ sort: 'near', lat: 37.5, lng: 127.0 });
    expect(res.status).toBe(200);
    expect(res.body.sort).toBe('near');
    expect(res.body.items[0].distance_km).not.toBeNull();
  });
  test('다른 사람 게시물 수정 불가 (403)', async () => {
    const res = await request(app).put(`/api/items/${itemId}`).set(bearer(B.token)).send({
      title: '수정', category: '기타', found_date: today, location_name: '어딘가',
    });
    expect(res.status).toBe(403);
  });
  test('작성자는 수정 가능', async () => {
    const res = await request(app).put(`/api/items/${itemId}`).set(bearer(A.token)).send({
      title: '남색 카드지갑 (수정)', category: '지갑·카드', found_date: today,
      location_name: '테스트역 3번 출구', lat: 37.5005, lng: 127.0005, hashtags: ['#카드지갑', '#남색'],
    });
    expect(res.status).toBe(200);
    expect(res.body.title).toContain('수정');
  });
  test('잘못된 ID 형식은 400', async () => {
    const res = await request(app).get('/api/items/not-a-uuid');
    expect(res.status).toBe(400);
  });
});

describe('북마크', () => {
  test('저장 → 중복 409 → 목록 → 취소', async () => {
    expect((await request(app).post(`/api/bookmarks/${itemId}`).set(bearer(B.token))).status).toBe(201);
    expect((await request(app).post(`/api/bookmarks/${itemId}`).set(bearer(B.token))).status).toBe(409);
    const list = await request(app).get('/api/bookmarks').set(bearer(B.token));
    expect(list.body.map((i) => i.id)).toContain(itemId);
    const detail = await request(app).get(`/api/items/${itemId}`).set(bearer(B.token));
    expect(detail.body.is_bookmarked).toBe(true);
    expect((await request(app).delete(`/api/bookmarks/${itemId}`).set(bearer(B.token))).status).toBe(200);
  });
});

describe('채팅 → 해결', () => {
  test('본인 게시물에는 채팅 불가', async () => {
    const res = await request(app).post('/api/chat/rooms').set(bearer(A.token)).send({ item_id: itemId });
    expect(res.status).toBe(400);
  });
  test('채팅방 생성 + 습득자에게 알림', async () => {
    const res = await request(app).post('/api/chat/rooms').set(bearer(B.token)).send({ item_id: itemId });
    expect(res.status).toBe(201);
    roomId = res.body.room_id;
    const again = await request(app).post('/api/chat/rooms').set(bearer(B.token)).send({ item_id: itemId });
    expect(again.body.existing).toBe(true);
  });
  test('메시지 전송 · 스팸 차단', async () => {
    const ok = await request(app).post(`/api/chat/rooms/${roomId}/messages`).set(bearer(B.token)).send({ content: '제 지갑 같아요!' });
    expect(ok.status).toBe(201);
    const spam = await request(app).post(`/api/chat/rooms/${roomId}/messages`).set(bearer(B.token)).send({ content: '010-1234-5678 로 연락주세요' });
    expect(spam.status).toBe(400);
    const unread = await request(app).get('/api/chat/unread-count').set(bearer(A.token));
    expect(unread.body.count).toBeGreaterThanOrEqual(1);
  });
  test('제3자는 채팅방 접근 불가', async () => {
    const res = await request(app).get(`/api/chat/rooms/${roomId}/messages`).set(bearer(C.token));
    expect(res.status).toBe(403);
  });
  test('습득자는 해결 확정 불가, 분실자만 가능', async () => {
    expect((await request(app).post(`/api/chat/rooms/${roomId}/resolve`).set(bearer(A.token))).status).toBe(403);
    const res = await request(app).post(`/api/chat/rooms/${roomId}/resolve`).set(bearer(B.token));
    expect(res.status).toBe(200);
    expect(res.body.finder.points).toBe(300);
    expect((await request(app).post(`/api/chat/rooms/${roomId}/resolve`).set(bearer(B.token))).status).toBe(409);
  });
  test('해결 후 게시물 · 분실 신고 상태 변경', async () => {
    const mine = await request(app).get('/api/items/user/mine').set(bearer(A.token));
    expect(mine.body.find((i) => i.id === itemId).status).toBe('resolved');
    const lost = await request(app).get('/api/lost-reports/mine').set(bearer(B.token));
    expect(lost.body.find((l) => l.id === lostId).status).toBe('closed');
  });
});

describe('신고', () => {
  let target;
  beforeAll(async () => {
    const res = await request(app).post('/api/items').set(bearer(A.token)).send({
      title: '신고 테스트 게시물', category: '기타', found_date: today, location_name: '테스트장소',
    });
    target = res.body.id;
  });
  test('3회 누적 시 숨김 + 작성자 온도 감소', async () => {
    const before = (await request(app).get('/api/auth/me').set(bearer(A.token))).body.trust_temp;
    for (const u of [B, C]) {
      const r = await request(app).post('/api/reports').set(bearer(u.token)).send({ item_id: target, reason: '허위 게시물' });
      expect(r.status).toBe(201);
    }
    const dup = await request(app).post('/api/reports').set(bearer(B.token)).send({ item_id: target, reason: '허위 게시물' });
    expect(dup.status).toBe(409);
    const third = await request(app).post('/api/reports').set(bearer(D.token)).send({ item_id: target, reason: '스팸·광고' });
    expect(third.body.hidden).toBe(true);
    const after = (await request(app).get('/api/auth/me').set(bearer(A.token))).body.trust_temp;
    expect(Number(after)).toBeCloseTo(Number(before) - 0.5, 1);
    expect((await request(app).get(`/api/items/${target}`)).status).toBe(404);
  });
});

describe('포인트 · 통계', () => {
  test('포인트 내역', async () => {
    const res = await request(app).get('/api/points').set(bearer(A.token));
    expect(res.body.history.length).toBeGreaterThanOrEqual(3);
  });
  test('준비 중인 항목은 차감 없이 400', async () => {
    const res = await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '커피 쿠폰 교환' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/준비 중/);
    expect((await request(app).get('/api/auth/me').set(bearer(A.token))).body.points).toBe(400); // 100+200+100
  });
  test('게시물 상단 노출: 내 게시물만, 7일간 목록 맨 위', async () => {
    const noItem = await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '게시물 상단 노출' });
    expect(noItem.status).toBe(400);
    const { body: other } = await request(app).post('/api/items').set(bearer(B.token))
      .send({ title: '남의 게시물', category: '기타', found_date: today, location_name: '다른역' });
    const notMine = await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '게시물 상단 노출', item_id: other.id });
    expect(notMine.status).toBe(400);
    const { body: older } = await request(app).post('/api/items').set(bearer(A.token))
      .send({ title: '상단 노출할 게시물', category: '기타', found_date: today, location_name: '노출역' }); // +100P → 500
    await request(app).post('/api/items').set(bearer(B.token))
      .send({ title: '나중에 올린 게시물', category: '기타', found_date: today, location_name: '다른역' });
    const res = await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '게시물 상단 노출', item_id: older.id });
    expect(res.status).toBe(200);
    expect(res.body.points).toBe(200);
    const days = (new Date(res.body.item.boosted_until) - Date.now()) / 864e5;
    expect(days).toBeGreaterThan(6.9);
    const list = (await request(app).get('/api/items')).body.items;
    expect(list[0].id).toBe(older.id); // 더 늦게 올린 게시물보다 위
    expect(list[0].is_boosted).toBe(true);
    // 내 주변순은 상단 노출보다 거리가 우선
    const { body: near } = await request(app).post('/api/items').set(bearer(B.token))
      .send({ title: '바로 옆 게시물', category: '기타', found_date: today, location_name: '여기', lat: 37.5, lng: 127.0 });
    const nearList = (await request(app).get('/api/items?sort=near&lat=37.5001&lng=127.0001')).body.items;
    expect(nearList[0].id).toBe(near.id);
  });
  test('신뢰 인증 뱃지: 부족하면 400, 구매 후 표시, 중복 구매 409', async () => {
    expect((await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '신뢰 인증 뱃지' })).status).toBe(400); // 200P
    await pool.query('UPDATE users SET points=600 WHERE phone=$1', [PHONE_A]);
    const res = await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '신뢰 인증 뱃지' });
    expect(res.status).toBe(200);
    expect(res.body.points).toBe(100);
    expect((await request(app).get('/api/auth/me').set(bearer(A.token))).body.has_badge).toBe(true);
    const mine = (await request(app).get('/api/items')).body.items.find((i) => i.title === '상단 노출할 게시물');
    expect(mine.finder_badge).toBe(true);
    expect((await request(app).post('/api/points/use').set(bearer(A.token)).send({ name: '신뢰 인증 뱃지' })).status).toBe(409);
  });
  test('통계', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.body.resolved_items).toBeGreaterThanOrEqual(1);
    expect(typeof res.body.resolve_rate).toBe('number');
  });
  test('업로드는 로그인 필요', async () => {
    expect((await request(app).post('/api/upload/images')).status).toBe(401);
  });
  test('Swagger 문서', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(Object.keys(res.body.paths).length).toBeGreaterThan(25);
  });
});
