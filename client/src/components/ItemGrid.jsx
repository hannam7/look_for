import { useEffect, useState, useRef } from 'react'
import { fetchItems, addBookmark, removeBookmark } from '../lib/api'

const EMOJI_MAP = {
  '지갑·카드':    { emoji: '👝', bg: 'rgba(252,108,154,0.15)' },
  '전자기기':     { emoji: '📱', bg: 'rgba(108,252,208,0.15)' },
  '가방·파우치':  { emoji: '👜', bg: 'rgba(252,208,108,0.15)' },
  '열쇠':         { emoji: '🔑', bg: 'rgba(108,176,252,0.15)' },
  '의류·액세서리':{ emoji: '👗', bg: 'rgba(176,108,252,0.15)' },
  '기타':         { emoji: '📦', bg: 'rgba(124,108,252,0.15)' },
}

function getTrustStyle(temp) {
  if (temp >= 39.5) return { cls: 'hot', emoji: '🔥', color: '#ff6b35', border: 'rgba(255,107,53,0.35)', bg: 'rgba(255,107,53,0.2)' }
  if (temp >= 37.5) return { cls: 'warm', emoji: '🌡', color: '#f5c842', border: 'rgba(245,200,66,0.35)', bg: 'rgba(245,200,66,0.2)' }
  return { cls: 'cool', emoji: '❄️', color: '#6cbcfc', border: 'rgba(108,188,252,0.35)', bg: 'rgba(108,188,252,0.2)' }
}

function ItemCard({ item, nearMode, onDetail, onChat, onBookmark }) {
  const trust = getTrustStyle(item.trust_temp || 36.5)
  const isNew = Date.now() - new Date(item.created_at) < 1000 * 60 * 60 * 3


  return (
    <div onClick={() => onDetail(item)} style={{
      background: 'var(--surface)', border: `1px solid ${item.is_boosted ? 'rgba(245,200,66,0.6)' : 'var(--border)'}`,
      boxShadow: item.is_boosted ? '0 0 0 1px rgba(245,200,66,0.25)' : 'none',
      borderRadius: 14, overflow: 'hidden', cursor: 'pointer', position: 'relative',
      transition: 'all 0.25s', animation: 'fadeIn 0.4s ease both',
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(124,108,252,0.4)'; e.currentTarget.style.transform = 'translateY(-3px)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = item.is_boosted ? 'rgba(245,200,66,0.6)' : 'var(--border)'; e.currentTarget.style.transform = 'translateY(0)' }}
    >
      {/* 신뢰 온도 */}
      <div style={{
        position: 'absolute', top: 8, left: 8, zIndex: 2,
        display: 'flex', alignItems: 'center', gap: 5,
        padding: '3px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700,
        background: trust.bg, border: `1px solid ${trust.border}`, color: trust.color,
      }}>
        {trust.emoji} {(item.trust_temp || 36.5).toFixed(1)}°
        {item.finder_badge && <span title="신뢰 인증 습득자">✅</span>}
      </div>

      {item.is_boosted && (
        <div style={{
          position: 'absolute', top: isNew ? 32 : 8, right: 8, zIndex: 2,
          padding: '2px 7px', borderRadius: 5, background: 'var(--gold)',
          color: '#1a1a1a', fontSize: 10, fontWeight: 800,
        }}>📌 추천</div>
      )}

      {isNew && (
        <div style={{
          position: 'absolute', top: 8, right: 8, zIndex: 2,
          padding: '2px 7px', borderRadius: 5, background: 'var(--accent2)',
          color: '#fff', fontSize: 10, fontWeight: 800, fontFamily: 'Space Mono, monospace',
        }}>NEW</div>
      )}

      {/* 북마크 */}
      <button onClick={e => { e.stopPropagation(); onBookmark(item) }} title={item.is_bookmarked ? '저장 취소' : '저장'} style={{
        position: 'absolute', top: 100, right: 8, zIndex: 2,
        width: 26, height: 26, borderRadius: 8, cursor: 'pointer', fontSize: 13,
        border: `1px solid ${item.is_bookmarked ? 'var(--gold)' : 'var(--border)'}`,
        background: item.is_bookmarked ? 'rgba(245,200,66,0.2)' : 'rgba(10,10,15,0.7)',
        color: item.is_bookmarked ? 'var(--gold)' : 'var(--muted)',
      }}>{item.is_bookmarked ? '★' : '☆'}</button>

      {/* 이미지 */}
      <div style={{
        width: '100%', height: 130,
        background: item.images?.[0] ? 'var(--surface2)' : (EMOJI_MAP[item.category]?.bg || 'rgba(124,108,252,0.15)'),
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 52, borderBottom: '1px solid var(--border)', overflow: 'hidden',
      }}>
        {item.images?.[0]
          ? <img src={item.images[0]} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : (EMOJI_MAP[item.category]?.emoji || '📦')
        }
      </div>

      <div style={{ padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            📍 {item.location_name}
            {item.distance_km != null && <span style={{ color: 'var(--accent3)', marginLeft: 4 }}>· {item.distance_km}km</span>}
            {nearMode && item.distance_km == null && <span style={{ marginLeft: 4 }}>· 위치 미등록</span>}
          </span>
          <span style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'Space Mono, monospace' }}>
            {new Date(item.found_date).toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })}
          </span>
        </div>

        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 5, lineHeight: 1.3 }}>{item.title}</div>

        {item.description && (
          <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, marginBottom: 8, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {item.description}
          </div>
        )}

        {item.hashtags?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
            {item.hashtags.slice(0, 3).map(t => (
              <span key={t} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 5, background: 'rgba(124,108,252,0.12)', color: 'var(--accent)', fontWeight: 500 }}>{t}</span>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 9, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: 'var(--accent3)' }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent3)', boxShadow: '0 0 5px var(--accent3)', display: 'inline-block' }} />
            보관 중
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <button onClick={e => { e.stopPropagation(); onDetail(item) }} style={{
              padding: '4px 10px', borderRadius: 6, border: '1px solid var(--accent)',
              background: 'transparent', color: 'var(--accent)', fontSize: 11, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            }}>상세</button>
            <button onClick={e => { e.stopPropagation(); onChat(item) }} style={{
              padding: '4px 10px', borderRadius: 6, border: '1px solid var(--accent3)',
              background: 'transparent', color: 'var(--accent3)', fontSize: 11, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            }}>💬 채팅</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ItemGrid({ filters, setFilters, reloadKey, user, items, setItems, onDetail, onChat, onRegister, onNeedAuth, showToast }) {
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState(filters.q)
  const debounceRef = useRef()

  // 검색어 입력 디바운스 (300ms)
  useEffect(() => {
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setQuery(filters.q), 300)
    return () => clearTimeout(debounceRef.current)
  }, [filters.q])

  const load = async (reset = true) => {
    setLoading(true)
    try {
      const nextPage = reset ? 1 : page + 1
      const params = { page: nextPage, limit: 16, q: query, category: filters.category, hashtag: filters.hashtag }
      if (filters.sort === 'near') {
        params.sort = 'near'
        try {
          const pos = JSON.parse(sessionStorage.getItem('pos') || 'null')
          if (pos) { params.lat = pos.lat; params.lng = pos.lng }
        } catch { /* 저장된 위치 없음 */ }
      }
      const data = await fetchItems(params)
      setItems(prev => reset ? data.items : [...prev, ...data.items])
      setTotal(data.total)
      setPage(nextPage)
    } catch (e) {
      showToast(e.message, 'warn')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load(true) }, [query, filters.category, filters.hashtag, filters.sort, reloadKey, user?.id])

  const toggleBookmark = async (item) => {
    if (!user) return onNeedAuth()
    try {
      if (item.is_bookmarked) await removeBookmark(item.id)
      else await addBookmark(item.id)
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_bookmarked: !item.is_bookmarked } : i))
      showToast(item.is_bookmarked ? '저장을 취소했어요.' : '🔖 게시물을 저장했어요.')
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const activeFilters = [
    filters.category && ['category', filters.category],
    filters.hashtag && ['hashtag', filters.hashtag],
    filters.q && ['q', `"${filters.q}"`],
  ].filter(Boolean)

  return (
    <main style={{ padding: '20px 24px', flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>총 {total}건</span>
          {activeFilters.map(([key, label]) => (
            <span key={key} onClick={() => setFilters(f => ({ ...f, [key]: '' }))} style={{
              fontSize: 11, padding: '3px 8px', borderRadius: 6, cursor: 'pointer',
              background: 'rgba(124,108,252,0.12)', color: 'var(--accent)', border: '1px solid rgba(124,108,252,0.3)',
            }}>{label} ✕</span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4, background: 'var(--surface)', padding: 3, borderRadius: 8, border: '1px solid var(--border)' }}>
          {[['latest', '최신순'], ['near', '내 주변순']].map(([key, label]) => (
            <button key={key} onClick={() => {
              if (key === 'near' && !user && !sessionStorage.getItem('pos'))
                return showToast('상단의 "📍 위치 인증 후 검색"을 먼저 눌러주세요.', 'warn')
              setFilters(f => ({ ...f, sort: key }))
            }} style={{
              padding: '5px 12px', borderRadius: 6, border: 'none', fontSize: 12, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif',
              background: filters.sort === key ? 'var(--accent)' : 'transparent',
              color: filters.sort === key ? '#fff' : 'var(--muted)',
            }}>{label}</button>
          ))}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ height: 260, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, opacity: 0.5 }} />
          ))}
        </div>
      ) : (
        <>
          {!loading && items.length === 0 && (
            <div style={{ padding: '14px 16px', marginBottom: 12, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--muted)' }}>
              조건에 맞는 습득물이 없어요. 잃어버린 물건이라면 <b style={{ color: 'var(--accent2)' }}>🙋 분실 신고</b>를 등록해두면 비슷한 물건이 올라올 때 알려드려요.
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
            {items.map(item => (
              <ItemCard key={item.id} item={item} nearMode={filters.sort === 'near'} onDetail={onDetail} onChat={onChat} onBookmark={toggleBookmark} />
            ))}

            {/* 등록 유도 카드 */}
            <div onClick={onRegister} style={{
              background: 'transparent', border: '2px dashed var(--border)',
              borderRadius: 14, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 10,
              padding: '32px 16px', cursor: 'pointer', minHeight: 240,
              transition: 'all 0.25s',
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'rgba(124,108,252,0.05)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'transparent' }}
            >
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(124,108,252,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📦</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.5 }}>
                분실물을 발견하셨나요?<br />
                등록하면 <span style={{ color: 'var(--gold)', fontWeight: 800 }}>100P</span> 즉시 적립!
              </div>
              <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>+ 새 습득물 등록 →</div>
            </div>
          </div>

          {items.length < total && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
              <button onClick={() => load(false)} disabled={loading} style={{
                padding: '10px 32px', borderRadius: 10,
                border: '1px solid var(--border)', background: 'transparent',
                color: 'var(--muted)', fontSize: 13, cursor: 'pointer',
                fontFamily: 'Noto Sans KR, sans-serif',
              }}>
                {loading ? '불러오는 중...' : `더 보기 (${total - items.length}건 남음)`}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  )
}