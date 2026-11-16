// 해시태그 정규화 · 날짜 검증 단위 테스트
const { normalizeTags } = require('../../src/utils/tags');
const { isNotFuture } = require('../../src/utils/date');

describe('normalizeTags', () => {
  test('# 자동 추가 · 공백 제거', () => {
    expect(normalizeTags(['지갑', '#갈색', ' 카 드 '])).toEqual(['#지갑', '#갈색', '#카드']);
  });
  test('중복 · 빈 값 제거', () => {
    expect(normalizeTags(['#지갑', '지갑', '', '#', '  '])).toEqual(['#지갑']);
  });
  test('최대 10개', () => {
    expect(normalizeTags(Array.from({ length: 15 }, (_, i) => `t${i}`))).toHaveLength(10);
  });
  test('배열이 아니면 빈 배열', () => {
    expect(normalizeTags('지갑')).toEqual([]);
    expect(normalizeTags(undefined)).toEqual([]);
  });
});

describe('isNotFuture (버그 #2 회귀 테스트)', () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  test('오늘 · 과거는 허용', () => {
    expect(isNotFuture(day(0))).toBe(true);
    expect(isNotFuture(day(-30))).toBe(true);
  });
  test('2일 이후는 거부', () => {
    expect(isNotFuture(day(2))).toBe(false);
    expect(isNotFuture(day(7))).toBe(false);
  });
  test('잘못된 값은 거부', () => {
    expect(isNotFuture('not-a-date')).toBe(false);
  });
});
