const express = require('express');
const { body } = require('express-validator');
const { query, withTransaction } = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { POLICY, applyPoints } = require('../services/points');
const { matchNewItem } = require('../services/matching');
const router = express.Router();

const CATS = ['지갑·카드', '전자기기', '가방·파우치', '열쇠', '의류·액세서리', '기타'];

const { normalizeTags } = require('../utils/tags');
const { isNotFuture } = require('../utils/date');

// 거리(km) 계산 SQL — $latIdx, $lngIdx 파라미터 위치를 받아 생성
const distanceSql = (latIdx, lngIdx) => `
  (6371 * 2 * ASIN(SQRT(
     POWER(SIN(RADIANS(i.lat - $${latIdx}) / 2), 2) +
     COS(RADIANS($${latIdx})) * COS(RADIANS(i.lat)) *
     POWER(SIN(RADIANS(i.lng - $${lngIdx}) / 2), 2)
  )))`;

// 인기 해시태그
router.get('/hashtags', async (req, res) => {
  const { rows } = await query(
    `SELECT tag, COUNT(*)::int AS cnt
       FROM items, UNNEST(hashtags) AS tag
      WHERE status='active'
      GROUP BY tag ORDER BY cnt DESC, tag LIMIT 20`
  );
  res.json(rows);
});

// 내 게시물
router.get('/user/mine', requireAuth, async (req, res) => {
  const { rows } = await query(
    "SELECT * FROM items WHERE user_id=$1 AND status!='deleted' ORDER BY created_at DESC",
    [req.userId]
  );
  res.json(rows);
});

// 목록 조회 (검색 · 카테고리 · 해시태그 · 거리순)
router.get('/', optionalAuth, async (req, res) => {
  const { q, category, hashtag, sort } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 16));

  const params = [];
  const conditions = ["i.status = 'active'"];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(i.title ILIKE $${params.length} OR i.description ILIKE $${params.length} OR i.location_name ILIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    conditions.push(`i.category = $${params.length}`);
  }
  if (hashtag) {
    params.push(hashtag);
    conditions.push(`$${params.length} = ANY(i.hashtags)`);
  }
  const where = conditions.join(' AND ');
  const countParams = [...params];

  // 거리순 정렬: 쿼리의 lat/lng → 없으면 로그인 사용자의 저장 위치
  let lat = parseFloat(req.query.lat);
  let lng = parseFloat(req.query.lng);
  if (sort === 'near' && (isNaN(lat) || isNaN(lng)) && req.userId) {
    const { rows } = await query('SELECT lat, lng FROM users WHERE id=$1', [req.userId]);
    if (rows[0]?.lat != null) { lat = +rows[0].lat; lng = +rows[0].lng; }
  }
  const nearMode = sort === 'near' && !isNaN(lat) && !isNaN(lng);

  let distanceSelect = 'NULL::float AS distance_km';
  // 최신순: 상단 노출(포인트 사용) 중인 게시물을 먼저
  const boostFirst = '(i.boosted_until IS NOT NULL AND i.boosted_until > NOW()) DESC';
  let orderBy = `${boostFirst}, i.created_at DESC`;
  if (nearMode) {
    params.push(lat, lng);
    const d = distanceSql(params.length - 1, params.length);
    distanceSelect = `CASE WHEN i.lat IS NULL THEN NULL ELSE ROUND(${d}::numeric, 1)::float END AS distance_km`;
    // 내 주변순은 거리만 기준 (상단 노출보다 위치가 우선)
    orderBy = `(i.lat IS NULL), ${d} ASC, i.created_at DESC`;
  }

  params.push(req.userId || null);
  const userIdx = params.length;
  params.push(limit, (page - 1) * limit);

  const [{ rows }, { rows: cnt }] = await Promise.all([
    query(
      `SELECT i.*, u.nickname AS finder_nickname, u.trust_temp::float AS trust_temp, u.has_badge AS finder_badge,
              (i.boosted_until IS NOT NULL AND i.boosted_until > NOW()) AS is_boosted,
              ${distanceSelect},
              EXISTS(SELECT 1 FROM bookmarks b WHERE b.item_id=i.id AND b.user_id=$${userIdx}) AS is_bookmarked
         FROM items i JOIN users u ON u.id=i.user_id
        WHERE ${where}
        ORDER BY ${orderBy}
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    ),
    query(`SELECT COUNT(*)::int AS count FROM items i WHERE ${where}`, countParams),
  ]);
  res.json({ items: rows, total: cnt[0].count, page, sort: nearMode ? 'near' : 'latest' });
});

// 상세 조회
router.get('/:id', optionalAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT i.*, u.nickname AS finder_nickname, u.id AS finder_id, u.trust_temp::float AS trust_temp,
            u.has_badge AS finder_badge, (i.boosted_until IS NOT NULL AND i.boosted_until > NOW()) AS is_boosted,
            EXISTS(SELECT 1 FROM bookmarks b WHERE b.item_id=i.id AND b.user_id=$2) AS is_bookmarked
       FROM items i JOIN users u ON u.id=i.user_id
      WHERE i.id=$1 AND i.status NOT IN ('deleted','hidden')`,
    [req.params.id, req.userId || null]
  );
  if (!rows.length) return res.status(404).json({ error: '게시물을 찾을 수 없습니다.' });
  res.json(rows[0]);
});

const itemValidators = [
  body('title').trim().isLength({ min: 2, max: 200 }).withMessage('제목은 2~200자로 입력하세요.'),
  body('category').isIn(CATS).withMessage('카테고리를 선택하세요.'),
  body('found_date').isISO8601().withMessage('습득 날짜가 올바르지 않습니다.')
    .custom(isNotFuture).withMessage('습득 날짜는 오늘 이후일 수 없습니다.'),
  body('location_name').trim().isLength({ min: 2, max: 200 }).withMessage('습득 장소를 입력하세요.'),
  body('lat').optional({ nullable: true }).isFloat({ min: -90, max: 90 }),
  body('lng').optional({ nullable: true }).isFloat({ min: -180, max: 180 }),
  body('images').optional().isArray({ max: 5 }).withMessage('사진은 최대 5장입니다.'),
];

// 등록 (+100P, 매칭 실행)
router.post('/', requireAuth, itemValidators, validate, async (req, res) => {
  const {
    title, description, category, found_date,
    location_name, lat, lng, storage_place, images = [],
  } = req.body;

  const { item, user } = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO items
       (user_id,title,description,category,found_date,
        location_name,lat,lng,storage_place,images,hashtags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [req.userId, title, description || null, category, found_date,
       location_name, lat ?? null, lng ?? null,
       storage_place || null, images, normalizeTags(req.body.hashtags)]
    );
    const user = await applyPoints(client, req.userId, POLICY.ITEM_REGISTER, rows[0].id);
    return { item: rows[0], user };
  });

  // 분실 신고와 자동 매칭 (실패해도 등록은 유지)
  let matched = 0;
  try { matched = await matchNewItem(item); } catch (e) { console.error('매칭 오류:', e.message); }

  res.status(201).json({ ...item, reward: POLICY.ITEM_REGISTER, user, matched });
});

// 수정 (작성자만)
router.put('/:id', requireAuth, itemValidators, validate, async (req, res) => {
  const { rows: found } = await query("SELECT user_id, status FROM items WHERE id=$1 AND status!='deleted'", [req.params.id]);
  if (!found.length) return res.status(404).json({ error: '게시물 없음' });
  if (found[0].user_id !== req.userId) return res.status(403).json({ error: '권한 없음' });
  // 반환 완료 · 숨김 게시물은 수정 불가 (수정 시 매칭 알림이 다시 나가는 문제 방지)
  if (found[0].status !== 'active')
    return res.status(409).json({ error: '보관 중인 게시물만 수정할 수 있습니다.' });

  const {
    title, description, category, found_date,
    location_name, lat, lng, storage_place, images = [],
  } = req.body;
  const { rows } = await query(
    `UPDATE items SET
       title=$1, description=$2, category=$3, found_date=$4, location_name=$5,
       lat=$6, lng=$7, storage_place=$8, images=$9, hashtags=$10, updated_at=NOW()
     WHERE id=$11 RETURNING *`,
    [title, description || null, category, found_date, location_name,
     lat ?? null, lng ?? null, storage_place || null, images,
     normalizeTags(req.body.hashtags), req.params.id]
  );
  try { await matchNewItem(rows[0]); } catch (e) { console.error('매칭 오류:', e.message); }
  res.json(rows[0]);
});

// 삭제 (소프트 삭제, 작성자만)
router.delete('/:id', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT user_id FROM items WHERE id=$1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: '게시물 없음' });
  if (rows[0].user_id !== req.userId) return res.status(403).json({ error: '권한 없음' });

  await withTransaction(async (client) => {
    await client.query("UPDATE items SET status='deleted', updated_at=NOW() WHERE id=$1", [req.params.id]);
    // 진행 중인 채팅방 종료
    const { rows: rooms } = await client.query(
      "UPDATE chat_rooms SET status='closed' WHERE item_id=$1 AND status='open' RETURNING id",
      [req.params.id]
    );
    for (const r of rooms) {
      await client.query(
        `INSERT INTO messages (room_id, sender_id, content, type)
         VALUES ($1,$2,'게시물이 삭제되어 채팅이 종료되었습니다.','system')`,
        [r.id, req.userId]
      );
    }
  });
  res.json({ message: '삭제되었습니다.' });
});

module.exports = router;
