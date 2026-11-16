// 인증 · 입력 검증 미들웨어 단위 테스트
process.env.JWT_SECRET = 'unit-test-secret';
const jwt = require('jsonwebtoken');
const { requireAuth, optionalAuth, signToken } = require('../../src/middleware/auth');

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};
const reqWith = (token) => ({ headers: token ? { authorization: `Bearer ${token}` } : {} });

describe('requireAuth', () => {
  test('토큰 없으면 401, next 호출 안 함', () => {
    const res = mockRes(); const next = jest.fn();
    requireAuth(reqWith(), res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
  test('위조된 토큰도 예외 없이 401 (서버 멈춤 버그 방지)', () => {
    const res = mockRes(); const next = jest.fn();
    expect(() => requireAuth(reqWith('broken.token.value'), res, next)).not.toThrow();
    expect(res.status).toHaveBeenCalledWith(401);
  });
  test('다른 키로 서명된 토큰은 401', () => {
    const res = mockRes(); const next = jest.fn();
    requireAuth(reqWith(jwt.sign({ userId: 'x' }, 'other-secret')), res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });
  test('만료된 토큰은 401', () => {
    const res = mockRes(); const next = jest.fn();
    const expired = jwt.sign({ userId: 'u1', exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    requireAuth(reqWith(expired), res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });
  test('정상 토큰이면 req.userId 설정 후 next', () => {
    const req = reqWith(signToken('user-123')); const next = jest.fn();
    requireAuth(req, mockRes(), next);
    expect(req.userId).toBe('user-123');
    expect(next).toHaveBeenCalled();
  });
});

describe('optionalAuth', () => {
  test('토큰 없어도 통과', () => {
    const req = reqWith(); const next = jest.fn();
    optionalAuth(req, mockRes(), next);
    expect(req.userId).toBeUndefined();
    expect(next).toHaveBeenCalled();
  });
  test('토큰 있으면 userId 설정', () => {
    const req = reqWith(signToken('u9')); const next = jest.fn();
    optionalAuth(req, mockRes(), next);
    expect(req.userId).toBe('u9');
  });
});

describe('signToken', () => {
  test('7일 유효기간', () => {
    const p = jwt.decode(signToken('u1'));
    expect(p.exp - p.iat).toBe(7 * 24 * 60 * 60);
  });
});

describe('validate (입력 검증)', () => {
  const { body } = require('express-validator');
  const validate = require('../../src/middleware/validate');
  const run = async (payload) => {
    const req = { body: payload };
    await body('phone').matches(/^010\d{8}$/).withMessage('올바른 번호를 입력하세요.').run(req);
    const res = mockRes(); const next = jest.fn();
    validate(req, res, next);
    return { res, next };
  };
  test('올바른 값이면 next', async () => {
    const { next } = await run({ phone: '01012345678' });
    expect(next).toHaveBeenCalled();
  });
  test('잘못된 값이면 400 + 첫 번째 오류 메시지', async () => {
    const { res, next } = await run({ phone: '123' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].error).toBe('올바른 번호를 입력하세요.');
  });
});
