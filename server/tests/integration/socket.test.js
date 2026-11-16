// 실시간 채팅 통합 테스트 (Socket.io ↔ API ↔ DB)
require('dotenv').config({ path: process.env.DOTENV || '.env.test' });
const http = require('http');
const request = require('supertest');
const { io: Client } = require('socket.io-client');
const { app, allowedOrigins } = require('../../src/app');
const initSocket = require('../../src/socket');
const { pool } = require('../../src/db');
const { resetUsers } = require('./helpers');

const PHONES = ['01066660001', '01066660002', '01066660003'];
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const today = new Date().toISOString().slice(0, 10);
let server, url, io, A, B, C, roomId;
const sockets = [];

const login = async (phone) => {
  const s = await request(app).post('/api/auth/send-code').send({ phone });
  return (await request(app).post('/api/auth/verify-code').send({ phone, code: s.body.code })).body.token;
};
const connect = (token) => new Promise((resolve, reject) => {
  const s = Client(url, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(s);
  s.on('connect', () => resolve(s));
  s.on('connect_error', (e) => reject(e));
});
const waitFor = (socket, event, ms = 3000) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`${event} 이벤트 없음`)), ms);
  socket.once(event, (d) => { clearTimeout(t); resolve(d); });
});

beforeAll(async () => {
  await resetUsers(PHONES);
  server = http.createServer(app);
  io = initSocket(server, allowedOrigins);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
  [A, B, C] = [await login(PHONES[0]), await login(PHONES[1]), await login(PHONES[2])];
});
afterAll(async () => {
  sockets.forEach((s) => s.disconnect());
  io.close();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('잘못된 토큰으로는 소켓 연결 거부', async () => {
  await expect(connect('broken')).rejects.toThrow('unauthorized');
});

test('채팅 요청 시 습득자에게 실시간 알림 · 채팅 목록 갱신', async () => {
  const sa = await connect(A);
  const item = (await request(app).post('/api/items').set(bearer(A)).send({
    title: '소켓 테스트 지갑', category: '지갑·카드', found_date: today, location_name: '소켓역',
  })).body;
  const noti = waitFor(sa, 'notification');
  const upd = waitFor(sa, 'chat_update');
  roomId = (await request(app).post('/api/chat/rooms').set(bearer(B)).send({ item_id: item.id })).body.room_id;
  expect((await noti).title).toMatch(/새 채팅 요청/);
  expect((await upd).room_id).toBe(roomId);
});

test('채팅방 참여자만 입장 가능', async () => {
  const sc = await connect(C);
  const ack = await new Promise((r) => sc.emit('join_room', roomId, r));
  expect(ack.ok).toBe(false);
});

test('메시지가 상대방에게 실시간 전달 (REST 저장 → 소켓 브로드캐스트)', async () => {
  const sa = await connect(A);
  await new Promise((r) => sa.emit('join_room', roomId, r));
  const got = waitFor(sa, 'new_message');
  const t0 = Date.now();
  await request(app).post(`/api/chat/rooms/${roomId}/messages`).set(bearer(B)).send({ content: '실시간 테스트' });
  const msg = await got;
  expect(msg.content).toBe('실시간 테스트');
  expect(Date.now() - t0).toBeLessThan(1000);
});

test('입력 중 표시는 같은 방 상대에게만 전달', async () => {
  const [sa, sb] = [await connect(A), await connect(B)];
  await new Promise((r) => sa.emit('join_room', roomId, r));
  await new Promise((r) => sb.emit('join_room', roomId, r));
  const typing = waitFor(sa, 'typing');
  sb.emit('typing', roomId);
  expect((await typing).room_id).toBe(roomId);
});

test('수령 확인 시 방 전체에 해결 이벤트 + 습득자 반환 알림', async () => {
  const sa = await connect(A);
  await new Promise((r) => sa.emit('join_room', roomId, r));
  const resolved = waitFor(sa, 'room_resolved');
  const noti = waitFor(sa, 'notification');
  await request(app).post(`/api/chat/rooms/${roomId}/resolve`).set(bearer(B));
  expect((await resolved).room_id).toBe(roomId);
  expect((await noti).type).toBe('resolved');
});
