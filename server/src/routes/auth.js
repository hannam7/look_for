require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { query } = require('../db');
const router = express.Router();

// Twilio Verify 클라이언트
let verifyClient = null;
try {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const twilio = require('twilio');
    verifyClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
} catch (e) {
  console.log('Twilio 미설정:', e.message);
}

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });

// 인증번호 발송
router.post('/send-code',
  body('phone').matches(/^010\d{8}$/).withMessage('올바른 번호를 입력하세요.'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    const { phone } = req.body;
    const e164 = '+82' + phone.slice(1); // 010... → +8210...

    if (verifyClient && process.env.TWILIO_VERIFY_SID) {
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

    // Twilio 미설정 시 개발 모드 (콘솔 출력)
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await query('UPDATE sms_verifications SET used=true WHERE phone=$1 AND used=false', [phone]);
    await query('INSERT INTO sms_verifications (phone, code, expires_at) VALUES ($1,$2,$3)', [phone, code, expiresAt]);
    console.log(`📱 [개발모드] ${phone} 인증코드: ${code}`);
    res.json({ message: '인증번호를 발송했습니다.', code });
  }
);

// 인증번호 확인
router.post('/verify-code',
  body('phone').matches(/^010\d{8}$/),
  body('code').isLength({ min: 6, max: 6 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ errors: errors.array() });

    const { phone, code } = req.body;
    const e164 = '+82' + phone.slice(1);

    if (verifyClient && process.env.TWILIO_VERIFY_SID) {
      try {
        const check = await verifyClient.verify.v2
          .services(process.env.TWILIO_VERIFY_SID)
          .verificationChecks.create({ to: e164, code });

        if (check.status !== 'approved') {
          return res.status(400).json({ error: '인증코드가 올바르지 않습니다.' });
        }
      } catch (e) {
        return res.status(400).json({ error: '인증 실패: ' + e.message });
      }
    } else {
      // 개발 모드 검증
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

    // 유저 생성 또는 업데이트
    const { rows: users } = await query(
      `INSERT INTO users (phone, is_verified) VALUES ($1, true)
       ON CONFLICT (phone) DO UPDATE SET is_verified=true, updated_at=NOW()
       RETURNING id, phone, nickname, is_verified, is_admin`,
      [phone]
    );
    res.json({ token: signToken(users[0].id), user: users[0] });
  }
);

// 위치 업데이트
router.put('/location', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  const { lat, lng } = req.body;
  await query('UPDATE users SET lat=$1, lng=$2 WHERE id=$3', [lat, lng, payload.userId]);
  res.json({ message: '위치 업데이트 완료' });
});

// 내 정보
router.get('/me', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '토큰 없음' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await query(
      'SELECT id, phone, nickname, is_verified, is_admin, lat, lng FROM users WHERE id=$1',
      [payload.userId]
    );
    if (!rows.length) return res.status(404).json({ error: '사용자 없음' });
    res.json(rows[0]);
  } catch {
    res.status(401).json({ error: '유효하지 않은 토큰' });
  }
});

// 닉네임 설정
router.put('/nickname',  async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: '로그인 필요' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { nickname } = req.body;
    if (!nickname || nickname.trim().length < 1 || nickname.trim().length > 20) {
      return res.status(400).json({ error: '닉네임은 1~20자로 입력해주세요.' });
    }
    const { rows } = await query(
      'UPDATE users SET nickname=$1 WHERE id=$2 RETURNING id, phone, nickname, is_verified, is_admin',
      [nickname.trim(), payload.userId]
    );
    res.json(rows[0]);
  } catch {
    res.status(401).json({ error: '유효하지 않은 토큰' });
  }
});

module.exports = router;