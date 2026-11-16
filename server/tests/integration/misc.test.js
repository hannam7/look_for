// 나머지 API 통합 테스트: 업로드 · 알림 읽음 · 분실 신고 종료 · 해시태그 · 포인트 사용처
require('dotenv').config({ path: process.env.DOTENV || '.env.test' });
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { app } = require('../../src/app');
const { pool } = require('../../src/db');
const { resetUsers } = require('./helpers');

const PHONES = ['01055550001', '01055550002'];
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const today = new Date().toISOString().slice(0, 10);
let A, B;
const login = async (phone) => {
  const s = await request(app).post('/api/auth/send-code').send({ phone });
  return (await request(app).post('/api/auth/verify-code').send({ phone, code: s.body.code })).body.token;
};
// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

beforeAll(async () => {
  await resetUsers(PHONES);
  [A, B] = [await login(PHONES[0]), await login(PHONES[1])];
});
afterAll(() => pool.end());

describe('이미지 업로드', () => {
  test('이미지 업로드 → URL로 실제 파일 조회', async () => {
    const r = await request(app).post('/api/upload/images').set(bearer(A)).attach('images', PNG, 'test.png');
    expect(r.status).toBe(200);
    const url = new URL(r.body.urls[0]);
    const file = await request(app).get(url.pathname);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toMatch(/image/);
    fs.unlinkSync(path.join(__dirname, '../../uploads', path.basename(url.pathname)));
  });
  test('이미지가 아닌 파일은 400', async () => {
    const r = await request(app).post('/api/upload/images').set(bearer(A)).attach('images', Buffer.from('hello'), 'a.txt');
    expect(r.status).toBe(400);
  });
  test('6장 이상은 400', async () => {
    let q = request(app).post('/api/upload/images').set(bearer(A));
    for (let i = 0; i < 6; i++) q = q.attach('images', PNG, `p${i}.png`);
    expect((await q).status).toBe(400);
  });
});

describe('알림 읽음 처리', () => {
  test('하나 읽음 → 모두 읽음', async () => {
    const item = (await request(app).post('/api/items').set(bearer(A)).send({
      title: '알림 테스트 물건', category: '기타', found_date: today, location_name: '알림역',
    })).body;
    await request(app).post('/api/chat/rooms').set(bearer(B)).send({ item_id: item.id });
    const list = (await request(app).get('/api/notifications').set(bearer(A))).body;
    expect(list.unread).toBeGreaterThanOrEqual(1);
    await request(app).put(`/api/notifications/${list.notifications[0].id}/read`).set(bearer(A));
    expect((await request(app).get('/api/notifications').set(bearer(A))).body.unread).toBe(list.unread - 1);
    await request(app).put('/api/notifications/read-all').set(bearer(A));
    expect((await request(app).get('/api/notifications').set(bearer(A))).body.unread).toBe(0);
  });
  test('남의 알림은 읽음 처리 불가 (404)', async () => {
    const mine = (await request(app).get('/api/notifications').set(bearer(A))).body.notifications[0];
    expect((await request(app).put(`/api/notifications/${mine.id}/read`).set(bearer(B))).status).toBe(404);
  });
});

describe('분실 신고 종료', () => {
  test('종료 후 상태 closed, 남의 신고는 종료 불가', async () => {
    const lr = (await request(app).post('/api/lost-reports').set(bearer(B)).send({
      title: '종료 테스트', category: '기타', lost_date: today, location_name: '종료역',
    })).body;
    expect((await request(app).put(`/api/lost-reports/${lr.id}/close`).set(bearer(A))).status).toBe(404);
    expect((await request(app).put(`/api/lost-reports/${lr.id}/close`).set(bearer(B))).status).toBe(200);
    const mine = (await request(app).get('/api/lost-reports/mine').set(bearer(B))).body;
    expect(mine.find((x) => x.id === lr.id).status).toBe('closed');
  });
});

describe('조회 API', () => {
  test('인기 해시태그는 개수 내림차순', async () => {
    const r = (await request(app).get('/api/items/hashtags')).body;
    for (let i = 1; i < r.length; i++) expect(r[i - 1].cnt).toBeGreaterThanOrEqual(r[i].cnt);
  });
  test('포인트 사용처 4개', async () => {
    expect((await request(app).get('/api/points/shop')).body).toHaveLength(4);
  });
  test('신고 사유 목록', async () => {
    expect((await request(app).get('/api/reports/reasons')).body).toContain('허위 게시물');
  });
  test('잘못된 페이지 값도 안전하게 처리', async () => {
    const r = await request(app).get('/api/items?page=-3&limit=99999');
    expect(r.status).toBe(200);
    expect(r.body.page).toBe(1);
    expect(r.body.items.length).toBeLessThanOrEqual(50);
  });
  test('없는 경로는 404 JSON', async () => {
    const r = await request(app).get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.body.error).toBeDefined();
  });
});
