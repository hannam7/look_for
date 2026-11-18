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

// ---------- 전화번호 우회 입력 차단 ----------
//   "o1o 23II 4567", "1234 5678"(010 생략), "공일공 일이삼사 오육칠팔", 전각 숫자 등
const KOR_DIGITS = { 공: '0', 영: '0', 빵: '0', 일: '1', 이: '2', 삼: '3', 사: '4', 오: '5', 육: '6', 륙: '6', 칠: '7', 팔: '8', 구: '9' };
const LOOKALIKE = { o: '0', O: '0', ㅇ: '0', '〇': '0', l: '1', I: '1', i: '1', '|': '1', ㅣ: '1' };

const normalizeDigits = (text = '') => {
  let t = String(text).normalize('NFKC'); // 전각 숫자 · 기호 → 일반 문자
  // 한글 숫자가 7글자 이상 이어지면 숫자로 (일반 문장에서는 거의 나오지 않는 길이)
  t = t.replace(/[공영빵일이삼사오육륙칠팔구](?:[\s\-.]*[공영빵일이삼사오육륙칠팔구]){6,}/g,
    (m) => m.replace(/[공영빵일이삼사오육륙칠팔구]/g, (c) => KOR_DIGITS[c]));
  // 숫자 바로 옆에 붙은 한글 숫자 3글자 이상도 숫자로 ("010 일이삼사 5678")
  const K = '[공영빵일이삼사오육륙칠팔구]';
  const toNum = (m) => m.replace(new RegExp(K, 'g'), (c) => KOR_DIGITS[c]);
  t = t.replace(new RegExp(`(\\d[\\s\\-.]*)(${K}{3,})`, 'g'), (_, a, k) => a + toNum(k))
       .replace(new RegExp(`(${K}{3,})(?=[\\s\\-.]*\\d)`, 'g'), (k) => toNum(k));
  // 숫자가 섞인 단어 안의 비슷한 글자(o→0, I·l→1)를 숫자로
  t = t.split(/(\s+)/).map((w) => (/\d/.test(w) ? w.replace(/[oOㅇ〇lIi|ㅣ]/g, (c) => LOOKALIKE[c]) : w)).join('');
  return t;
};

const looksLikePhone = (text = '') => {
  const t = normalizeDigits(text);
  // 숫자 사이 구분자(공백 · - · . · _ · /)를 없앤 숫자 덩어리
  const runs = t.match(/\d(?:[\s\-._/]*\d)*/g) || [];
  return runs.some((r) => {
    const digits = r.replace(/\D/g, '');
    if (/^01[016789]\d{7,8}$/.test(digits)) return true;          // 010-xxxx-xxxx (우회 포함)
    if (/(^|\D)\d{4}[\s\-._/]*\d{4}(\D|$)/.test(r)) return true;  // 1234 5678 (앞자리 생략)
    return false;
  });
};

const checkSpam = (text = '') => {
  const hit = SPAM_PATTERNS.find((p) => p.re.test(text));
  if (hit) return hit.reason;
  if (looksLikePhone(text)) return '전화번호';
  return null;
};

module.exports = { checkSpam, SPAM_PATTERNS, normalizeDigits, looksLikePhone };
