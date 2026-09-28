// 매칭 알고리즘 단위 테스트 (DB 불필요)
const { scoreMatch, isMatch, tokenize, haversineKm, MATCH_THRESHOLD } = require('../src/services/matching');

const lost = {
  title: '갈색 반지갑 잃어버렸어요', description: '가죽 지갑, 카드 들어있어요',
  category: '지갑·카드', lost_date: '2026-09-20', location_name: '교대역',
  lat: 37.4934, lng: 127.0140, hashtags: ['#지갑', '#갈색'],
};
const item = {
  title: '갈색 가죽 반지갑 (남성용)', description: '교대역 편의점에서 발견. 카드 여러 장',
  category: '지갑·카드', found_date: '2026-09-21', location_name: '교대역 1번 출구',
  lat: 37.4939, lng: 127.0137, hashtags: ['#지갑', '#갈색', '#카드'],
};

describe('scoreMatch', () => {
  test('비슷한 물건은 임계값 이상 점수', () => {
    const { score, detail } = scoreMatch(lost, item);
    expect(score).toBeGreaterThanOrEqual(MATCH_THRESHOLD);
    expect(detail.category).toBe(30);
    expect(detail.location).toBeGreaterThan(10);
  });

  test('비슷한 물건은 매칭 조건 충족', () => {
    expect(isMatch(scoreMatch(lost, item))).toBe(true);
  });

  test('같은 카테고리·같은 날짜여도 내용이 다르면 매칭 안 됨', () => {
    const other = {
      title: '아이폰 15 블루 케이스', description: '버스정류장 벤치', category: '지갑·카드',
      found_date: lost.lost_date, location_name: '신논현역', lat: 37.5045, lng: 127.0250, hashtags: ['#아이폰'],
    };
    const r = scoreMatch(lost, other);
    expect(r.detail.category + r.detail.date).toBe(45);
    expect(isMatch(r)).toBe(false);
  });

  test('카테고리가 다르면 0점', () => {
    expect(scoreMatch(lost, { ...item, category: '전자기기' }).score).toBe(0);
  });

  test('분실일보다 이틀 이상 먼저 습득된 물건은 날짜 점수 0', () => {
    const { detail } = scoreMatch(lost, { ...item, found_date: '2026-09-17' });
    expect(detail.date).toBe(0);
  });

  test('14일 이상 지나면 날짜 점수 0, 당일이면 만점', () => {
    expect(scoreMatch(lost, { ...item, found_date: '2026-10-10' }).detail.date).toBe(0);
    expect(scoreMatch(lost, { ...item, found_date: '2026-09-20' }).detail.date).toBe(15);
  });

  test('5km 이상 떨어지면 위치 점수 0', () => {
    const far = { ...item, lat: 37.5665, lng: 126.9780 }; // 시청
    expect(scoreMatch(lost, far).detail.location).toBe(0);
  });

  test('좌표가 없으면 장소명으로 비교', () => {
    const a = { ...lost, lat: null, lng: null };
    const b = { ...item, lat: null, lng: null };
    expect(scoreMatch(a, b).detail.location).toBeGreaterThan(0);
  });

  test('점수는 100점을 넘지 않음', () => {
    const same = { ...item, found_date: lost.lost_date, title: lost.title, description: lost.description, hashtags: lost.hashtags, lat: lost.lat, lng: lost.lng };
    expect(scoreMatch(lost, same).score).toBeLessThanOrEqual(100);
  });
});

describe('유틸', () => {
  test('tokenize: 특수문자 제거, 2글자 이상', () => {
    expect([...tokenize('에어팟 (화이트)! a')]).toEqual(['에어팟', '화이트']);
  });
  test('haversineKm: 강남역~교대역 약 1.3km', () => {
    const km = haversineKm(37.4979, 127.0276, 37.4939, 127.0137);
    expect(km).toBeGreaterThan(1);
    expect(km).toBeLessThan(1.6);
  });
});
