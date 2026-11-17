/**
 * 분실물 자동 매칭 알고리즘
 *
 * 분실 신고(lost_report) 와 습득물(item) 사이의 유사도를 0~100점으로 계산한다.
 *
 *   항목          배점   계산 방식
 *   ----------   ----   -------------------------------------------------
 *   카테고리        30    같으면 30 (다르면 매칭 대상에서 제외)
 *   해시태그        20    Jaccard 유사도 × 20
 *   키워드          20    제목·설명 토큰 겹침 비율 × 20
 *   날짜            15    습득일이 분실일 이후일수록, 가까울수록 높음 (14일 이내)
 *   위치            15    좌표가 있으면 거리(5km 이내) / 없으면 장소명 토큰 겹침
 *
 *   색상 불일치  -50    두 글 모두 색상이 있는데 서로 다르면 감점 (갈색 지갑 ↔ 검은 지갑)
 *
 *   아래 두 조건을 모두 만족해야 매칭으로 저장한다.
 *    - 총점 MATCH_THRESHOLD(50점) 이상
 *    - 내용 유사도(해시태그 + 키워드) MIN_CONTENT_SCORE(8점) 이상
 *      → 같은 카테고리·같은 날짜라는 이유만으로 매칭되는 것을 방지
 */
const { query } = require('../db');
const { createNotification } = require('./notify');

const WEIGHTS = { category: 30, hashtag: 20, keyword: 20, date: 15, location: 15 };
const MATCH_THRESHOLD = 50;
const MIN_CONTENT_SCORE = 8;
const DATE_WINDOW_DAYS = 14;
// 분실 날짜를 정확히 모르고 '오늘'로 적는 경우가 많아, 습득일이 분실일보다 최대 7일 앞서도 후보로 봄 (날짜 점수는 0)
const DATE_TOLERANCE_DAYS = 7;
const DISTANCE_WINDOW_KM = 5;

const COLOR_PENALTY = -50;
// 색상 계열 (같은 계열은 같은 색으로 봄)
const COLOR_FAMILIES = {
  black: ['검은', '검정', '블랙', '까만'],
  white: ['흰', '하얀', '화이트', '흰색'],
  brown: ['갈색', '브라운', '밤색'],
  red: ['빨간', '빨강', '레드'],
  blue: ['파란', '파랑', '블루', '남색', '네이비', '하늘색'],
  green: ['초록', '녹색', '그린', '카키'],
  yellow: ['노란', '노랑', '옐로'],
  gray: ['회색', '그레이', '쥐색'],
  pink: ['분홍', '핑크'],
  purple: ['보라', '퍼플'],
  beige: ['베이지', '아이보리'],
  silver: ['은색', '실버'],
  gold: ['금색', '골드'],
  orange: ['주황', '오렌지'],
};
const colorsOf = (text = '') => {
  const t = String(text).toLowerCase();
  return new Set(Object.entries(COLOR_FAMILIES).filter(([, ws]) => ws.some((w) => t.includes(w))).map(([k]) => k));
};

const STOPWORDS = new Set(['근처', '에서', '발견', '분실', '잃어버림', '잃어버렸어요', '있습니다', '입니다', '주세요']);

// ---------- 유틸 ----------

// 조사 제거 (3글자 이상 단어만 — "지갑을" → "지갑", "케이스는" → "케이스")
const JOSA = ['에서', '으로', '에게', '을', '를', '은', '는', '에', '로'];
const stripJosa = (t) => {
  if (t.length < 3 || !/[가-힣]$/.test(t)) return t;
  const j = JOSA.find((x) => t.endsWith(x) && t.length - x.length >= 2);
  return j ? t.slice(0, -j.length) : t;
};

// 한글/영문/숫자 토큰 추출 (2글자 이상, 불용어 제외, 조사 제거)
const tokenize = (text = '') =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^0-9a-z가-힣\s]/g, ' ')
      .split(/\s+/)
      .map(stripJosa)
      .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
  );

const normalizeTags = (tags = []) =>
  new Set((tags || []).map((t) => String(t).replace(/^#/, '').trim().toLowerCase()).filter(Boolean));

const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
};

// 두 단어가 같은 뜻인지 (완전 일치 또는 앞부분 일치: "검은" ↔ "검은색", "카드" ↔ "카드지갑")
const similarWord = (x, y) =>
  x === y || (Math.min(x.length, y.length) >= 2 && (x.startsWith(y) || y.startsWith(x)));

// 작은 집합 기준 겹침 비율 (키워드 개수 차이가 큰 경우에 유리)
const overlap = (a, b) => {
  if (!a.size || !b.size) return 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  let inter = 0;
  for (const x of small) if ([...big].some((y) => similarWord(x, y))) inter++;
  return inter / small.size;
};

// 두 좌표 사이 거리 (km, 하버사인 공식)
const haversineKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

const hasCoord = (o) => o.lat !== null && o.lat !== undefined && o.lng !== null && o.lng !== undefined;

// ---------- 점수 계산 (순수 함수) ----------

const scoreMatch = (lost, item) => {
  const detail = { category: 0, hashtag: 0, keyword: 0, date: 0, location: 0 };

  // 1) 카테고리 — 다르면 매칭하지 않음
  if (lost.category !== item.category) return { score: 0, detail };
  detail.category = WEIGHTS.category;

  // 2) 해시태그
  detail.hashtag = Math.round(jaccard(normalizeTags(lost.hashtags), normalizeTags(item.hashtags)) * WEIGHTS.hashtag);

  // 3) 키워드 (제목 + 설명 + 해시태그 텍스트)
  const lostTokens = tokenize(`${lost.title} ${lost.description || ''} ${(lost.hashtags || []).join(' ')}`);
  const itemTokens = tokenize(`${item.title} ${item.description || ''} ${(item.hashtags || []).join(' ')}`);
  detail.keyword = Math.round(overlap(lostTokens, itemTokens) * WEIGHTS.keyword);

  // 4) 날짜 — 습득일이 분실일 이후일수록 점수 (하루 오차 허용). 그보다 앞서면 0점이지만 후보에서는 빼지 않음
  const dayMs = 24 * 60 * 60 * 1000;
  const diffDays = (new Date(item.found_date) - new Date(lost.lost_date)) / dayMs;
  if (diffDays >= -1 && diffDays <= DATE_WINDOW_DAYS) {
    detail.date = Math.round(WEIGHTS.date * (1 - Math.max(0, diffDays) / DATE_WINDOW_DAYS));
  }

  // 5) 위치
  if (hasCoord(lost) && hasCoord(item)) {
    const km = haversineKm(+lost.lat, +lost.lng, +item.lat, +item.lng);
    detail.distance_km = Math.round(km * 10) / 10;
    detail.location = Math.round(WEIGHTS.location * Math.max(0, 1 - km / DISTANCE_WINDOW_KM));
  } else {
    detail.location = Math.round(overlap(tokenize(lost.location_name), tokenize(item.location_name)) * WEIGHTS.location);
  }

  // 6) 색상 불일치 감점
  const lostColors = colorsOf(`${lost.title} ${lost.description || ''} ${(lost.hashtags || []).join(' ')}`);
  const itemColors = colorsOf(`${item.title} ${item.description || ''} ${(item.hashtags || []).join(' ')}`);
  if (lostColors.size && itemColors.size && ![...lostColors].some((c) => itemColors.has(c))) {
    detail.color = COLOR_PENALTY;
  }

  const score = Math.max(0, detail.category + detail.hashtag + detail.keyword + detail.date + detail.location + (detail.color || 0));
  return { score, detail };
};

const isMatch = ({ score, detail }) =>
  score >= MATCH_THRESHOLD && detail.hashtag + detail.keyword >= MIN_CONTENT_SCORE;

// ---------- DB 연동 ----------

const saveMatch = (lostId, itemId, score, detail) =>
  query(
    `INSERT INTO matches (lost_report_id, item_id, score, score_detail)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (lost_report_id, item_id)
     DO UPDATE SET score=EXCLUDED.score, score_detail=EXCLUDED.score_detail
     RETURNING (xmax = 0) AS inserted`,
    [lostId, itemId, score, detail]
  );

// 분실 신고 1건 → 현재 게시 중인 습득물 전체와 비교
const matchLostReport = async (lost) => {
  const { rows: items } = await query(
    `SELECT * FROM items
      WHERE status='active' AND category=$1 AND user_id<>$2
        AND found_date >= ($3::date - INTERVAL '${DATE_TOLERANCE_DAYS} days')`,
    [lost.category, lost.user_id, lost.lost_date]
  );
  const results = [];
  let newCount = 0;
  for (const item of items) {
    const result = scoreMatch(lost, item);
    const { score, detail } = result;
    if (isMatch(result)) {
      const { rows } = await saveMatch(lost.id, item.id, score, detail);
      if (rows[0]?.inserted) newCount++;
      results.push({ item_id: item.id, score });
    }
  }
  // 새로 찾은 매칭이 있을 때만 알림
  if (newCount) {
    await createNotification(
      lost.user_id, 'match',
      '🔎 비슷한 습득물을 찾았어요',
      `"${lost.title}"과(와) 유사한 습득물 ${newCount}건이 있습니다.`
    );
  }
  return results.sort((a, b) => b.score - a.score);
};

// 습득물 1건 등록 → 열려 있는 분실 신고 전체와 비교
const matchNewItem = async (item) => {
  const { rows: reports } = await query(
    `SELECT * FROM lost_reports
      WHERE status='open' AND category=$1 AND user_id<>$2
        AND lost_date <= ($3::date + INTERVAL '${DATE_TOLERANCE_DAYS} days')`,
    [item.category, item.user_id, item.found_date]
  );
  let count = 0;
  for (const lost of reports) {
    const result = scoreMatch(lost, item);
    const { score, detail } = result;
    if (isMatch(result)) {
      const { rows } = await saveMatch(lost.id, item.id, score, detail);
      count++;
      if (rows[0]?.inserted) {
        await createNotification(
          lost.user_id, 'match',
          '🔎 새 습득물이 매칭되었어요',
          `"${item.title}" — 내 분실 신고 "${lost.title}"과(와) ${score}% 일치`
        );
      }
    }
  }
  return count;
};

module.exports = {
  scoreMatch, isMatch, matchLostReport, matchNewItem,
  tokenize, stripJosa, similarWord, overlap, jaccard, colorsOf, haversineKm, MATCH_THRESHOLD, MIN_CONTENT_SCORE, WEIGHTS,
};
