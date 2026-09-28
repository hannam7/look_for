const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { supabase } = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

// Supabase 미설정(로컬 Docker) 시 서버 디스크에 저장
const LOCAL_DIR = path.join(__dirname, '../../uploads');

const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_, file, cb) =>
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(Object.assign(new Error('이미지 파일만 가능합니다.'), { status: 400 })),
});

router.post('/images', requireAuth, upload.array('images', 5), async (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: '파일 없음' });

  const urls = [];
  for (const file of req.files) {
    let ext = file.originalname.split('.').pop().toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) ext = 'jpg';
    const name = `${randomUUID()}.${ext}`;

    if (supabase) {
      const filePath = `items/${name}`;
      const { error } = await supabase.storage
        .from('items')
        .upload(filePath, file.buffer, { contentType: file.mimetype, upsert: false });
      if (error) { console.error('업로드 오류:', error.message); continue; }
      const { data } = supabase.storage.from('items').getPublicUrl(filePath);
      if (data?.publicUrl) urls.push(data.publicUrl);
    } else {
      fs.mkdirSync(LOCAL_DIR, { recursive: true });
      fs.writeFileSync(path.join(LOCAL_DIR, name), file.buffer);
      urls.push(`${req.protocol}://${req.get('host')}/uploads/${name}`);
    }
  }

  if (!urls.length) return res.status(500).json({ error: '모든 파일 업로드 실패' });
  res.json({ urls });
});

module.exports = router;
module.exports.LOCAL_DIR = LOCAL_DIR;
