// 알림 서비스 단위 테스트 — DB와 소켓을 가짜로 대체
jest.mock('../../src/db', () => ({ query: jest.fn() }));
jest.mock('../../src/socket/io', () => ({ emitToUser: jest.fn() }));
const db = require('../../src/db');
const io = require('../../src/socket/io');
const { createNotification } = require('../../src/services/notify');

beforeEach(() => jest.clearAllMocks());

test('DB 저장 후 해당 사용자에게 실시간 전송', async () => {
  const saved = { id: 'n1', user_id: 'u1', type: 'match', title: 't' };
  db.query.mockResolvedValue({ rows: [saved] });
  const out = await createNotification('u1', 'match', 't', 'b');
  expect(db.query.mock.calls[0][1]).toEqual(['u1', 'match', 't', 'b']);
  expect(io.emitToUser).toHaveBeenCalledWith('u1', 'notification', saved);
  expect(out).toBe(saved);
});

test('DB 오류가 나도 예외를 던지지 않음 (본 기능은 계속 진행)', async () => {
  db.query.mockRejectedValue(new Error('db down'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(createNotification('u1', 'chat', 't', 'b')).resolves.toBeUndefined();
  expect(io.emitToUser).not.toHaveBeenCalled();
});
