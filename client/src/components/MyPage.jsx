import { useState, useEffect } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const EMOJI_MAP = {
  '지갑·카드': '👝', '전자기기': '📱',
  '가방·파우치': '👜', '열쇠': '🔑',
  '의류·액세서리': '👗', '기타': '📦',
}

export default function MyPage({ user, onClose, showToast, onDetail }) {
  const [tab, setTab] = useState('mine')
  const [myItems, setMyItems] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)

  const getToken = () => localStorage.getItem('token')

  useEffect(() => {
    if (!user) return
    loadAll()
  }, [user])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [mineRes, bmRes] = await Promise.all([
        fetch(`${API}/api/items/user/mine`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }),
        fetch(`${API}/api/bookmarks`, {
          headers: { Authorization: `Bearer ${getToken()}` }
        }),
      ])
      const mine = await mineRes.json()
      const bm = await bmRes.json()
      if (Array.isArray(mine)) setMyItems(mine)
      if (Array.isArray(bm)) setBookmarks(bm)
    } catch {
      showToast('불러오기 실패', 'warn')
    } finally {
      setLoading(false)
    }
  }

  const deleteItem = async (id) => {
    if (!confirm('이 게시물을 삭제할까요?')) return
    try {
      await fetch(`${API}/api/items/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getToken()}` }
      })
      setMyItems(prev => prev.filter(i => i.id !== id))
      showToast('삭제되었습니다.')
    } catch {
      showToast('삭제 실패', 'warn')
    }
  }

  const list = tab === 'mine' ? myItems : bookmarks

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.8)',
      backdropFilter: 'blur(10px)',
      zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 18,
        width: '100%', maxWidth: 680,
        maxHeight: '90vh',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* 헤더 */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, color: '#fff' }}>
              {(user?.nickname || '?')[0]}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{user?.nickname || '닉네임 없음'}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                {user?.phone?.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3')}
                {user?.is_verified && <span style={{ marginLeft: 6, color: 'var(--accent3)', fontSize: 11 }}>✅ 인증됨</span>}
              </div>
            </div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        {/* 탭 */}
        <div style={{ display: 'flex', gap: 4, padding: '12px 24px 0', borderBottom: '1px solid var(--border)' }}>
          {[
            { key: 'mine', label: '내 등록 게시물', count: myItems.length },
            { key: 'bookmarks', label: '저장한 게시물', count: bookmarks.length },
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              padding: '8px 16px', borderRadius: '8px 8px 0 0',
              border: 'none', background: tab === t.key ? 'var(--accent)' : 'transparent',
              color: tab === t.key ? '#fff' : 'var(--muted)',
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              {t.label}
              <span style={{ marginLeft: 6, padding: '1px 6px', borderRadius: 10, background: tab === t.key ? 'rgba(255,255,255,0.2)' : 'var(--surface2)', fontSize: 11 }}>
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* 목록 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1,2,3].map(i => <div key={i} style={{ height: 80, background: 'var(--surface2)', borderRadius: 12, animation: 'pulse 1.5s infinite' }} />)}
            </div>
          ) : list.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--muted)' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>{tab === 'mine' ? '📦' : '🔖'}</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {tab === 'mine' ? '등록한 게시물이 없습니다' : '저장한 게시물이 없습니다'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {list.map(item => (
                <div key={item.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: 14, background: 'var(--surface2)',
                  border: '1px solid var(--border)', borderRadius: 12,
                  cursor: 'pointer', transition: 'all 0.2s',
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(124,108,252,0.4)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                >
                  {/* 이미지 */}
                  <div style={{
                    width: 56, height: 56, borderRadius: 10,
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 24, flexShrink: 0, overflow: 'hidden',
                  }}>
                    {item.images?.[0]
                      ? <img src={item.images[0]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : EMOJI_MAP[item.category] || '📦'
                    }
                  </div>

                  {/* 정보 */}
                  <div style={{ flex: 1, minWidth: 0 }} onClick={() => onDetail(item)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                      <span style={{
                        fontSize: 10, padding: '2px 7px', borderRadius: 99, fontWeight: 700,
                        background: item.status === 'active' ? 'rgba(108,252,208,0.15)' : 'rgba(124,108,252,0.15)',
                        color: item.status === 'active' ? 'var(--accent3)' : 'var(--accent)',
                        border: `1px solid ${item.status === 'active' ? 'rgba(108,252,208,0.3)' : 'rgba(124,108,252,0.3)'}`,
                      }}>
                        {item.status === 'active' ? '보관 중' : item.status === 'resolved' ? '해결 완료' : '삭제됨'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      📍 {item.location_name} · {new Date(item.found_date).toLocaleDateString('ko-KR')}
                    </div>
                    {item.hashtags?.length > 0 && (
                      <div style={{ display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' }}>
                        {item.hashtags.slice(0, 4).map(t => (
                          <span key={t} style={{ fontSize: 11, padding: '1px 6px', borderRadius: 5, background: 'rgba(124,108,252,0.12)', color: 'var(--accent)' }}>{t}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 버튼 */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button onClick={() => onDetail(item)} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>
                      보기
                    </button>
                    {tab === 'mine' && (
                      <button onClick={() => deleteItem(item.id)} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(252,108,154,0.3)', background: 'transparent', color: 'var(--accent2)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>
                        삭제
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}