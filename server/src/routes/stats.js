const express = require('express');
const { query } = require('../db');
const router = express.Router();

// 메인 화면 통계
router.get('/', async (_, res) => {
  const { rows } = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status <> 'deleted')::int              AS total_items,
       COUNT(*) FILTER (WHERE status = 'active')::int                AS active_items,
       COUNT(*) FILTER (WHERE status = 'resolved')::int              AS resolved_items,
       (SELECT COUNT(*)::int FROM lost_reports WHERE status='open')  AS open_lost_reports,
       (SELECT COUNT(*)::int FROM users)                             AS users
     FROM items`
  );
  const s = rows[0];
  const base = s.active_items + s.resolved_items;
  s.resolve_rate = base ? Math.round((s.resolved_items / base) * 1000) / 10 : 0;
  res.json(s);
});

module.exports = router;
