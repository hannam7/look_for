const express = require('express');
const { body } = require('express-validator');
const { query, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { POLICY, applyPoints } = require('../services/points');
const { createNotification } = require('../services/notify');
const router = express.Router();

const REASONS = ['허위 게시물', '스팸·광고', '부적절한 내용', '개인정보 노출', '기타'];
const HIDE_THRESHOLD = 3; // 신고 3회 누적 시 자동 숨김

router.get('/reasons', (_, res) => res.json(REASONS));

router.post('/', requireAuth,
  body('item_id').isUUID().withMessage('게시물 ID가 올바르지 않습니다.'),
  body('reason').isIn(REASONS).withMessage('신고 사유를 선택하세요.'),
  body('description').optional({ nullable: true }).isLength({ max: 500 }),
  validate,
  async (req, res) => {
    const { item_id, reason, description } = req.body;
    const { rows: item } = await query(
      "SELECT id, user_id, title, status FROM items WHERE id=$1 AND status!='deleted'",
      [item_id]
    );
    if (!item.length) return res.status(404).json({ error: '게시물 없음' });
    if (item[0].user_id === req.userId)
      return res.status(400).json({ error: '본인 게시물은 신고할 수 없습니다.' });

    const { rowCount } = await query(
      `INSERT INTO reports (item_id, reporter_id, reason, description)
       VALUES ($1,$2,$3,$4) ON CONFLICT (item_id, reporter_id) DO NOTHING`,
      [item_id, req.userId, reason, description || null]
    );
    if (!rowCount) return res.status(409).json({ error: '이미 신고한 게시물입니다.' });

    const { rows: cnt } = await query('SELECT COUNT(*)::int AS count FROM reports WHERE item_id=$1', [item_id]);
    let hidden = false;
    if (cnt[0].count >= HIDE_THRESHOLD && item[0].status === 'active') {
      await withTransaction(async (client) => {
        await client.query("UPDATE items SET status='hidden', updated_at=NOW() WHERE id=$1", [item_id]);
        await applyPoints(client, item[0].user_id, POLICY.ITEM_HIDDEN, item_id);
      });
      await createNotification(
        item[0].user_id, 'report',
        '⚠️ 게시물이 숨김 처리되었습니다',
        `"${item[0].title}" 게시물이 신고 ${HIDE_THRESHOLD}회 누적으로 숨김 처리되었어요.`
      );
      hidden = true;
    }
    res.status(201).json({ message: '신고 접수 완료', report_count: cnt[0].count, hidden });
  }
);

module.exports = router;
