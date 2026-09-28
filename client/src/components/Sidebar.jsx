import { useEffect, useState } from 'react'
import { fetchHashtags } from '../lib/api'

export default function Sidebar({ filters, setFilters, reloadKey }) {
  const [hotTags, setHotTags] = useState([])

  // 실제 등록된 게시물 기준 인기 해시태그
  useEffect(() => {
    fetchHashtags()
      .then(rows => setHotTags(rows.slice(0, 12).map(r => r.tag)))
      .catch(() => {})
  }, [reloadKey])

const categories = [
  { label: '전체 보기',     value: '',         color: '#7c6cfc', emoji: '🔍' },
  { label: '지갑 · 카드',  value: '지갑·카드', color: '#fc6c9a', emoji: '👝' },
  { label: '전자기기',      value: '전자기기',  color: '#6cfcd0', emoji: '📱' },
  { label: '가방 · 파우치', value: '가방·파우치', color: '#fcd06c', emoji: '👜' },
  { label: '열쇠',          value: '열쇠',      color: '#6cb0fc', emoji: '🔑' },
  { label: '의류 · 액세서리', value: '의류·액세서리', color: '#b06cfc', emoji: '👗' },
  { label: '기타',          value: '기타',      color: '#7a7a96', emoji: '📦' },
]


  return (
    <aside style={{
      borderRight: '1px solid var(--border)', padding: '20px 16px',
      position: 'sticky', top: 64, height: 'calc(100vh - 64px)', overflowY: 'auto',
      width: 250, flexShrink: 0,
    }}>
      {/* 검색 */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 10 }}>검색</div>
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', fontSize: 13 }}>🔍</span>
          <input
            value={filters.q}
            onChange={e => setFilters(f => ({ ...f, q: e.target.value }))}
            placeholder="물건 이름, 특징..."
            style={{
              width: '100%', padding: '9px 14px 9px 34px',
              background: 'var(--surface2)', border: '1px solid var(--border)',
              borderRadius: 9, color: 'var(--text)', fontSize: 13,
              fontFamily: 'Noto Sans KR, sans-serif', outline: 'none',
            }}
          />
        </div>
      </div>

      {/* 카테고리 */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 10 }}>카테고리</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {categories.map(cat => (
            <div key={cat.value}
              onClick={() => setFilters(f => ({ ...f, category: cat.value }))}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '7px 10px', borderRadius: 8, cursor: 'pointer',
                fontSize: 13,
                background: filters.category === cat.value ? 'var(--surface2)' : 'transparent',
                color: filters.category === cat.value ? 'var(--text)' : 'var(--muted)',
                transition: 'all 0.15s',
              }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>{cat.emoji}</span>
              {cat.label}
            </div>
          ))}
        </div>
      </div>

      {/* 해시태그 */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 10 }}>🔥 인기 해시태그</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {hotTags.length === 0 && <span style={{ fontSize: 12, color: 'var(--muted)' }}>아직 해시태그가 없어요</span>}
          {hotTags.map(tag => (
            <span key={tag}
              onClick={() => setFilters(f => ({ ...f, hashtag: f.hashtag === tag ? '' : tag }))}
              style={{
                padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 500,
                cursor: 'pointer',
                background: filters.hashtag === tag ? 'rgba(124,108,252,0.18)' : 'rgba(252,108,154,0.08)',
                border: filters.hashtag === tag ? '1px solid var(--accent)' : '1px solid rgba(252,108,154,0.3)',
                color: filters.hashtag === tag ? 'var(--accent)' : 'var(--accent2)',
              }}>
              {tag}
            </span>
          ))}
        </div>
      </div>
    </aside>
  )
}