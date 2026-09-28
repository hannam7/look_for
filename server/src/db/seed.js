require('dotenv').config();
const { pool } = require('./index');

// 샘플 데이터 — 재실행 시 샘플 계정(0101111xxxx)의 데이터만 지우고 다시 넣음
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

const USERS = [
  { phone: '01011110001', nickname: '김민준', points: 1250, temp: 38.5 },
  { phone: '01011110002', nickname: '이서연', points: 400,  temp: 37.0 },
  { phone: '01011110003', nickname: '박지호', points: 100,  temp: 36.5 },
];

// owner: USERS 인덱스
const ITEMS = [
  { owner: 0, title: '검은색 크로스백 (여성용)', description: '강남역 2번 출구 근처 카페 의자에서 발견.', category: '가방·파우치',
    found: 1, location_name: '강남역 2번 출구', lat: 37.4979, lng: 127.0276, storage_place: '스타벅스 강남점', hashtags: ['#가방', '#검은색', '#강남역'] },
  { owner: 1, title: '에어팟 프로 케이스 (화이트)', description: '선릉역 2호선 좌석 아래에서 발견.', category: '전자기기',
    found: 1, location_name: '선릉역', lat: 37.5044, lng: 127.0491, storage_place: '본인 보관', hashtags: ['#에어팟', '#화이트', '#지하철'] },
  { owner: 0, title: '갈색 가죽 반지갑 (남성용)', description: '교대역 1번 출구 편의점 카운터에서 발견. 카드 여러 장.', category: '지갑·카드',
    found: 2, location_name: '교대역 1번 출구', lat: 37.4939, lng: 127.0137, storage_place: '교대역 GS25', hashtags: ['#지갑', '#갈색', '#카드'] },
  { owner: 1, title: '자동차 스마트키 (현대)', description: '역삼역 공영주차장 입구에서 주움.', category: '열쇠',
    found: 3, location_name: '역삼역 공영주차장', lat: 37.5006, lng: 127.0364, storage_place: '주차장 관리실', hashtags: ['#열쇠', '#차키', '#현대'] },
  { owner: 0, title: '아이폰 15 (블루 케이스)', description: '신논현역 버스정류장 벤치 위에서 발견. 잠금 걸려 있음.', category: '전자기기',
    found: 0, location_name: '신논현역 버스정류장', lat: 37.5045, lng: 127.0250, storage_place: '본인 보관', hashtags: ['#아이폰', '#휴대폰', '#블루'] },
  { owner: 1, title: '회색 니트 목도리', description: '양재시민의숲 산책로 벤치.', category: '의류·액세서리',
    found: 4, location_name: '양재시민의숲', lat: 37.4700, lng: 127.0356, storage_place: '공원 관리사무소', hashtags: ['#목도리', '#회색'] },
  { owner: 0, title: '학생증 + 교통카드 케이스', description: '강남역 11번 출구 계단에서 발견.', category: '지갑·카드',
    found: 0, location_name: '강남역 11번 출구', lat: 37.4985, lng: 127.0282, storage_place: '강남역 역무실', hashtags: ['#학생증', '#카드', '#강남역'] },
];

// 박지호가 지갑을 잃어버린 상황 → 3번 아이템과 매칭 예시
const LOST_REPORTS = [
  { owner: 2, title: '갈색 반지갑 잃어버렸어요', description: '가죽 지갑, 카드 들어있어요', category: '지갑·카드',
    lost: 3, location_name: '교대역', lat: 37.4934, lng: 127.0140, hashtags: ['#지갑', '#갈색'] },
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 샘플 데이터 입력 시작...');
    await client.query('BEGIN');

    const userIds = [];
    for (const u of USERS) {
      const { rows } = await client.query(
        `INSERT INTO users (phone, nickname, is_verified, points, trust_temp)
         VALUES ($1, $2, true, $3, $4)
         ON CONFLICT (phone) DO UPDATE SET nickname=$2, points=$3, trust_temp=$4
         RETURNING id`,
        [u.phone, u.nickname, u.points, u.temp]
      );
      userIds.push(rows[0].id);
      console.log(`  👤 ${u.nickname}`);
    }

    // 기존 샘플 데이터 정리
    await client.query('DELETE FROM chat_rooms WHERE finder_id = ANY($1) OR loser_id = ANY($1)', [userIds]);
    await client.query('DELETE FROM items WHERE user_id = ANY($1)', [userIds]);
    await client.query('DELETE FROM lost_reports WHERE user_id = ANY($1)', [userIds]);

    for (const it of ITEMS) {
      await client.query(
        `INSERT INTO items
         (user_id,title,description,category,found_date,
          location_name,lat,lng,storage_place,images,hashtags)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'{}',$10)`,
        [userIds[it.owner], it.title, it.description, it.category, daysAgo(it.found),
         it.location_name, it.lat, it.lng, it.storage_place, it.hashtags]
      );
      console.log(`  📦 ${it.title}`);
    }

    const lostRows = [];
    for (const lr of LOST_REPORTS) {
      const { rows } = await client.query(
        `INSERT INTO lost_reports
         (user_id,title,description,category,lost_date,location_name,lat,lng,hashtags)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [userIds[lr.owner], lr.title, lr.description, lr.category, daysAgo(lr.lost),
         lr.location_name, lr.lat, lr.lng, lr.hashtags]
      );
      lostRows.push(rows[0]);
      console.log(`  🙋 ${lr.title}`);
    }

    await client.query('COMMIT');

    // 매칭 실행 (커밋 후)
    const { matchLostReport } = require('../services/matching');
    for (const lr of lostRows) {
      const result = await matchLostReport(lr);
      console.log(`  🔎 "${lr.title}" 매칭 ${result.length}건`, result.map((r) => r.score));
    }
    console.log('✅ 샘플 데이터 완료!');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('❌ 실패:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
seed();
