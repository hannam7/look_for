// 채팅 스팸 필터 단위 테스트 (버그 #4 회귀 테스트 포함)
const { checkSpam } = require('../../src/utils/spamFilter');

describe('차단해야 하는 메시지', () => {
  test.each([
    ['https://open.kakao.com/o/abc', '외부 링크'],
    ['www.naver.com 들어가보세요', '외부 링크'],
    ['naver.com/abc 참고', '외부 링크'],
    ['010-1234-5678 로 연락주세요', '전화번호'],
    ['01012345678', '전화번호'],
    ['010 1234 5678', '전화번호'],
    ['abc@naver.com 으로 메일주세요', '이메일'],
    ['카톡 아이디 abc123 이에요', '메신저 아이디'],
    ['kakao id: lostfound', '메신저 아이디'],
    ['오픈채팅으로 와주세요', '메신저 아이디'],
    ['광고 문의 환영합니다', '광고'],
    ['홍보합니다 많이 와주세요', '광고'],
  ])('%s → %s', (text, reason) => {
    expect(checkSpam(text)).toBe(reason);
  });
});

describe('허용해야 하는 메시지 (오탐 방지)', () => {
  test.each([
    '광고판 옆 벤치에서 주웠어요',
    '홍보물 붙은 기둥 근처예요',
    '제 지갑 같아요! 안에 학생증 있어요',
    '내일 오후 3시에 교대역 2번 출구에서 만날까요?',
    '카톡으로 사진 보냈어요',
    '0.5km 정도 떨어진 곳이에요',
  ])('%s', (text) => {
    expect(checkSpam(text)).toBeNull();
  });
});
