require('dotenv').config();
const { pool } = require('./index');

const USERS = [
  { phone: '01011110001', nickname: '김민준' },
  { phone: '01011110002', nickname: '이서연' },
  { phone: '01011110003', nickname: '박지호' },
];

const ITEMS = [
  {
    title: '검은색 크로스백 (여성용)',
    description: '강남역 2번 출구 근처 카페 의자에서 발견.',
    category: '가방·파우치',
    found_date: '2025-03-19',
    location_name: '강남역 2번 출구',
    lat: 37.4979, lng: 127.0276,
    storage_place: '스타벅스 강남점',
    hashtags: ['#가방', '#검은색', '#강남역']
  },
  {
    title: '에어팟 프로 케이스 (화이트)',
    description: '선릉역 3호선 좌석 아래에서 발견.',
    category: '전자기기',
    found_date: '2025-03-19',
    location_name: '선릉역 3호선',
    lat: 37.5044, lng: 127.0491,
    storage_place: '본인 보관',
    hashtags: ['#에어팟', '#화이트', '#지하철']
  },
  {
    title: '갈색 반지갑 (남성용)',
    description: '교대역 1번 출구 편의점 카운터에서 발견.',
    category: '지갑·카드',
    found_date: '2025-03-18',
    location_name: '교대역 1번 출구',
    lat: 37.4939, lng: 127.0137,
    storage_place: '교대역 GS25',
    hashtags: ['#지갑', '#갈색', '#카드']
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 샘플 데이터 입력 시작...');
    await client.query('BEGIN');

    const userIds = [];
    for (const u of USERS) {
      const { rows } = await client.query(
        `INSERT INTO users (phone, nickname, is_verified)
         VALUES ($1, $2, true)
         ON CONFLICT (phone) DO UPDATE SET nickname=$2
         RETURNING id`,
        [u.phone, u.nickname]
      );
      userIds.push(rows[0].id);
      console.log(`  👤 ${u.nickname}`);
    }

    for (let i = 0; i < ITEMS.length; i++) {
      const it = ITEMS[i];
      await client.query(
        `INSERT INTO items
         (user_id,title,description,category,found_date,
          location_name,lat,lng,storage_place,images,hashtags)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'{}', $10)`,
        [userIds[i % userIds.length],
         it.title, it.description, it.category,
         it.found_date, it.location_name,
         it.lat, it.lng, it.storage_place, it.hashtags]
      );
      console.log(`  📦 ${it.title}`);
    }

    await client.query('COMMIT');
    console.log('✅ 샘플 데이터 완료!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ 실패:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
seed();