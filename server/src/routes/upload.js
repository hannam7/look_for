const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { supabase } = require('../db');
const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, file, cb) =>
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(new Error('이미지 파일만 가능합니다.')),
});

router.post('/images', upload.array('images', 5), async (req, res) => {
  if (!req.files?.length)
    return res.status(400).json({ error: '파일 없음' });

  const urls = [];
  for (const file of req.files) {
    const ext = file.originalname.split('.').pop();
    const path = `items/${uuidv4()}.${ext}`;
    const { error } = await supabase.storage
      .from('items')
      .upload(path, file.buffer, { contentType: file.mimetype });
    if (error) return res.status(500).json({ error: '업로드 실패: ' + error.message });
    const { data } = supabase.storage.from('items').getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  res.json({ urls });
});

module.exports = router;