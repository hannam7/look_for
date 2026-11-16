const express = require('express');
const { body } = require('express-validator');
const { query } = require('../db');
const { requireAuth, signToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const router = express.Router();

const USER_FIELDS = 'id, phone, nickname, is_verified, is_admin, lat, lng, points, trust_temp, has_badge';

// Twilio Verify 클라이언트
let verifyClient = null;
try {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const twilio = require('twilio');
    verifyClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
} catch (e) {
  console.log('Twilio 미설정:', e.message);
}
const useTwilio = () => verifyClient && process.env.TWILIO_VERIFY_SID;

// 인증번호 발송
router.post('/send-code',
  body('phone').matches(/^010\d{8}$/).withMessage('올바른 번호를 입력하세요.'),
  validate,
  async (req, res) => {
    const { phone } = req.body;
    const e164 = '+82' + phone.slice(1); // 010... → +8210...

    if (useTwilio()) {
      try {
        await verifyClient.verify.v2
          .services(process.env.TWILIO_VERIFY_SID)
          .verifications.create({ to: e164, channel: 'sms' });
        return res.json({ message: '인증번호를 발송했습니다.' });
      } catch (e) {
        console.error('Twilio Verify 오류:', e.message);
        return res.status(500).json({ error: 'SMS 발송 실패: ' + e.message });
      }
    }

    // Twilio 미설정 시 개발 모드 (응답에 코드 포함)
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await query('UPDATE sms_verifications SET used=true WHERE phone=$1 AND used=false', [phone]);
    await query('INSERT INTO sms_verifications (phone, code, expires_at) VALUES ($1,$2,$3)', [phone, code, expiresAt]);
    console.log(`📱 [개발모드] ${phone} 인증코드: ${code}`);
    res.json({ message: '인증번호를 발송했습니다.', code });
  }
);

// 인증번호 확인 → 로그인/회원가입
router.post('/verify-code',
  body('phone').matches(/^010\d{8}$/).withMessage('올바른 번호를 입력하세요.'),
  body('code').isLength({ min: 6, max: 6 }).withMessage('인증번호 6자리를 입력하세요.'),
  validate,
  async (req, res) => {
    const { phone, code } = req.body;
    const e164 = '+82' + phone.slice(1);

    if (useTwilio()) {
      try {
        const check = await verifyClient.verify.v2
          .services(process.env.TWILIO_VERIFY_SID)
          .verificationChecks.create({ to: e164, code });
        if (check.status !== 'approved')
          return res.status(400).json({ error: '인증코드가 올바르지 않습니다.' });
      } catch (e) {
        return res.status(400).json({ error: '인증 실패: ' + e.message });
      }
    } else {
      const { rows } = await query(
        `SELECT id FROM sms_verifications
         WHERE phone=$1 AND code=$2 AND used=false AND expires_at > NOW()
         ORDER BY created_at DESC LIMIT 1`,
        [phone, code]
      );
      if (!rows.length)
        return res.status(400).json({ error: '코드가 올바르지 않거나 만료되었습니다.' });
      await query('UPDATE sms_verifications SET used=true WHERE id=$1', [rows[0].id]);
    }

    const { rows: users } = await query(
      `INSERT INTO users (phone, is_verified) VALUES ($1, true)
       ON CONFLICT (phone) DO UPDATE SET is_verified=true, updated_at=NOW()
       RETURNING ${USER_FIELDS}, is_banned`,
      [phone]
    );
    if (users[0].is_banned) return res.status(403).json({ error: '이용이 정지된 계정입니다.' });
    delete users[0].is_banned;
    res.json({ token: signToken(users[0].id), user: users[0] });
  }
);

// 내 정보
router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query(`SELECT ${USER_FIELDS} FROM users WHERE id=$1`, [req.userId]);
  if (!rows.length) return res.status(404).json({ error: '사용자 없음' });
  res.json(rows[0]);
});

// 위치 업데이트
router.put('/location', requireAuth,
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('위도가 올바르지 않습니다.'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('경도가 올바르지 않습니다.'),
  validate,
  async (req, res) => {
    const { lat, lng } = req.body;
    await query('UPDATE users SET lat=$1, lng=$2, updated_at=NOW() WHERE id=$3', [lat, lng, req.userId]);
    res.json({ message: '위치 업데이트 완료', lat, lng });
  }
);

// 닉네임 설정
router.put('/nickname', requireAuth,
  body('nickname').trim().isLength({ min: 1, max: 20 }).withMessage('닉네임은 1~20자로 입력해주세요.'),
  validate,
  async (req, res) => {
    const { rows } = await query(
      `UPDATE users SET nickname=$1, updated_at=NOW() WHERE id=$2 RETURNING ${USER_FIELDS}`,
      [req.body.nickname, req.userId]
    );
    res.json(rows[0]);
  }
);

module.exports = router;
