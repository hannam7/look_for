// 해시태그 정규화: 공백 제거 · '#' 붙이기 · 중복 제거 · 최대 10개
const normalizeTags = (tags) =>
  Array.isArray(tags)
    ? [...new Set(
        tags
          .map((t) => String(t).trim().replace(/\s+/g, ''))
          .filter((t) => t && t !== '#')
          .map((t) => (t.startsWith('#') ? t : '#' + t))
      )].slice(0, 10)
    : [];

module.exports = { normalizeTags };
