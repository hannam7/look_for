/**
 * 채팅 스팸 · 개인정보 필터
 *  - 외부 링크, 전화번호, 이메일, 메신저 아이디 공유 차단 (거래는 플랫폼 안에서)
 *  - 광고 문구는 "광고문의", "홍보합니다" 같은 형태만 차단
 *    → "광고판 옆 벤치"처럼 단어만 들어간 일반 문장은 허용
 */
const SPAM_PATTERNS = [
  { re: /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, reason: '이메일' },
  { re: /https?:\/\/|www\.|[a-z0-9-]+\.(com|net|kr|co\.kr|io|me|ly)(\/|\b)/i, reason: '외부 링크' },
  { re: /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, reason: '전화번호' },
  { re: /(카톡|카카오톡|kakao|라인|텔레그램|telegram|인스타|insta)\s*(아이디|id|ID|:)/i, reason: '메신저 아이디' },
  { re: /오픈\s*채팅|open\.kakao/i, reason: '메신저 아이디' },
  { re: /(광고|홍보)\s*(문의|합니다|해요|드립니다|환영)/, reason: '광고' },
];

const checkSpam = (text = '') => {
  const hit = SPAM_PATTERNS.find((p) => p.re.test(text));
  return hit ? hit.reason : null;
};

module.exports = { checkSpam, SPAM_PATTERNS };
