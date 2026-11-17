// 디버깅 단계에서 고친 버그의 회귀 테스트 (API ↔ DB)
require('dotenv').config({ path: process.env.DOTENV || '.env.test' });
const request = require('supertest');
const { app } = require('../../src/app');
const { pool } = require('../../src/db');
const { resetUsers } = require('./helpers');

const PHONES = ['01088880001', '01088880002', '01088880003'];
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const login = async (phone) => {
  const s = await request(app).post('/api/auth/send-code').send({ phone });
  const r = await request(app).post('/api/auth/verify-code').send({ phone, code: s.body.code });
  return r.body.token;
};
let A, B, C;

beforeAll(async () => {
  await resetUsers(PHONES);
  [A, B, C] = [await login(PHONES[0]), await login(PHONES[1]), await login(PHONES[2])];
});
afterAll(() => pool.end());

describe('버그 #2 미래 날짜 등록', () => {
  test('습득일이 미래면 400', async () => {
    const r = await request(app).post('/api/items').set(bearer(A))
      .send({ title: '미래 물건', category: '기타', found_date: day(5), location_name: '테스트역' });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/오늘 이후/);
  });
  test('분실일이 미래면 400', async () => {
    const r = await request(app).post('/api/lost-reports').set(bearer(B))
      .send({ title: '미래 분실', category: '기타', lost_date: day(5), location_name: '테스트역' });
    expect(r.status).toBe(400);
  });
  test('오늘 날짜는 정상 등록', async () => {
    const r = await request(app).post('/api/items').set(bearer(A))
      .send({ title: '오늘 물건', category: '기타', found_date: day(0), location_name: '테스트역' });
    expect(r.status).toBe(201);
  });
});

describe('버그 #3 반환 완료 게시물 수정 시 매칭 알림 재발송', () => {
  test('반환 완료 게시물은 수정 불가(409), 분실자 알림 증가 없음', async () => {
    const item = (await request(app).post('/api/items').set(bearer(A)).send({
      title: '파란 우산', category: '기타', found_date: day(0), location_name: '회귀역', hashtags: ['#우산', '#파란색'],
    })).body;
    const room = (await request(app).post('/api/chat/rooms').set(bearer(B)).send({ item_id: item.id })).body;
    await request(app).post(`/api/chat/rooms/${room.room_id}/resolve`).set(bearer(B));
    await request(app).post('/api/lost-reports').set(bearer(C)).send({
      title: '파란 우산 잃어버림', category: '기타', lost_date: day(0), location_name: '회귀역', hashtags: ['#우산', '#파란색'],
    });
    const before = (await request(app).get('/api/notifications').set(bearer(C))).body.unread;
    const r = await request(app).put(`/api/items/${item.id}`).set(bearer(A)).send({
      title: '파란 우산 (수정)', category: '기타', found_date: day(0), location_name: '회귀역', hashtags: ['#우산'],
    });
    expect(r.status).toBe(409);
    const after = (await request(app).get('/api/notifications').set(bearer(C))).body.unread;
    expect(after).toBe(before);
  });
});

describe('버그 #4 스팸 필터 오탐 · 미탐', () => {
  let roomId;
  beforeAll(async () => {
    const item = (await request(app).post('/api/items').set(bearer(A)).send({
      title: '검은 장갑', category: '의류·액세서리', found_date: day(0), location_name: '회귀역',
    })).body;
    roomId = (await request(app).post('/api/chat/rooms').set(bearer(B)).send({ item_id: item.id })).body.room_id;
  });
  const send = (content) => request(app).post(`/api/chat/rooms/${roomId}/messages`).set(bearer(B)).send({ content });
  test('"광고판 옆 벤치" 는 허용', async () => { expect((await send('광고판 옆 벤치에서 주웠어요')).status).toBe(201); });
  test('이메일은 차단', async () => { expect((await send('abc@naver.com 으로 연락주세요')).status).toBe(400); });
  test('카톡 아이디는 차단', async () => { expect((await send('카톡 아이디 abc123')).status).toBe(400); });
});

describe('버그 #5 삭제된 게시물의 채팅방', () => {
  test('게시물 삭제 시 채팅방 종료 · 메시지 전송 불가', async () => {
    const item = (await request(app).post('/api/items').set(bearer(A)).send({
      title: '흰색 텀블러', category: '기타', found_date: day(0), location_name: '회귀역',
    })).body;
    const roomId = (await request(app).post('/api/chat/rooms').set(bearer(B)).send({ item_id: item.id })).body.room_id;
    expect((await request(app).delete(`/api/items/${item.id}`).set(bearer(A))).status).toBe(200);
    const msg = await request(app).post(`/api/chat/rooms/${roomId}/messages`).set(bearer(B)).send({ content: '아직 있나요?' });
    expect(msg.status).toBe(400);
    const list = (await request(app).get(`/api/chat/rooms/${roomId}/messages`).set(bearer(B))).body;
    expect(list.at(-1).content).toMatch(/삭제되어 채팅이 종료/);
  });
});

describe('버그 #6 인증번호 요청 제한', () => {
  test('같은 번호는 1분 5회까지, 6번째는 429', async () => {
    const phone = '01088889999';
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await request(app).post('/api/auth/send-code').send({ phone })).status);
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes[5]).toBe(429);
  });
  test('다른 번호는 같은 IP여도 계속 요청 가능', async () => {
    const r = await request(app).post('/api/auth/send-code').send({ phone: '01088889998' });
    expect(r.status).toBe(200);
  });
});

describe('매칭 개선 (버그 #1) — 조사가 붙은 분실 신고도 매칭', () => {
  test('"검은 지갑을 잃어버렸어요" → "검은색 지갑" 매칭', async () => {
    await request(app).post('/api/items').set(bearer(A)).send({
      title: '검은색 지갑', category: '지갑·카드', found_date: day(0), location_name: '조사역', hashtags: ['#지갑'],
    });
    const r = await request(app).post('/api/lost-reports').set(bearer(C)).send({
      title: '검은 지갑을 잃어버렸어요', category: '지갑·카드', lost_date: day(0), location_name: '조사역', hashtags: ['#지갑'],
    });
    const hit = r.body.matches.find((m) => m.title === '검은색 지갑');
    expect(hit).toBeDefined();
    expect(hit.score_detail.keyword).toBe(20);
  });
});

describe('매칭 개선 (11월) — 분실 날짜를 늦게 적어도 매칭', () => {
  test('습득일이 분실일보다 5일 앞서도 내용이 같으면 매칭 (날짜 점수 0)', async () => {
    await request(app).post('/api/items').set(bearer(A))
      .send({ title: '신한 체크카드', category: '지갑·카드', found_date: day(-5), location_name: '이공관 로비' });
    const r = await request(app).post('/api/lost-reports').set(bearer(C))
      .send({ title: '신한 체크카드 잃어버렸어요', category: '지갑·카드', lost_date: day(0), location_name: '이공관' });
    const hit = r.body.matches.find((m) => m.title === '신한 체크카드');
    expect(hit).toBeDefined();
    expect(hit.score_detail.date).toBe(0);
  });
  test('8일 이상 앞선 습득물은 후보에서 제외', async () => {
    await request(app).post('/api/items').set(bearer(A))
      .send({ title: '국민 체크카드', category: '지갑·카드', found_date: day(-9), location_name: '이공관 로비' });
    const r = await request(app).post('/api/lost-reports').set(bearer(C))
      .send({ title: '국민 체크카드 분실', category: '지갑·카드', lost_date: day(0), location_name: '이공관' });
    expect(r.body.matches.find((m) => m.title === '국민 체크카드')).toBeUndefined();
  });
});
