import { useState, useEffect } from 'react'
import { fetchMyItems, fetchBookmarks, fetchMyLostReports, fetchLostMatches, closeLostReport, deleteItem as apiDeleteItem } from '../lib/api'
import MatchList from './MatchList'

const EMOJI_MAP = {
  '지갑·카드': '👝', '전자기기': '📱',
  '가방·파우치': '👜', '열쇠': '🔑',
  '의류·액세서리': '👗', '기타': '📦',
}

export default function MyPage({ user, initialTab = 'mine', onClose, showToast, onDetail, onEdit, onChanged, onLost }) {
  const [tab, setTab] = useState(initialTab)
  const [myItems, setMyItems] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [lostReports, setLostReports] = useState([])
  const [openLost, setOpenLost] = useState(null)   // 펼친 분실 신고 id
  const [matches, setMatches] = useState({})       // { [lostId]: [...] }
  const [loading, setLoading] = useState(true)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [mine, bm, lost] = await Promise.all([fetchMyItems(), fetchBookmarks(), fetchMyLostReports()])
      setMyItems(mine)
      setBookmarks(bm)
      setLostReports(lost)
      // 분실 신고 탭으로 들어온 경우 첫 번째 신고를 펼침
      if (initialTab === 'lost' && lost[0]) toggleLost(lost[0].id)
    } catch {
      showToast('불러오기 실패', 'warn')
    } finally {
      setLoading(false)
    }
  }

  const deleteItem = async (id) => {
    if (!confirm('이 게시물을 삭제할까요?')) return
    try {
      await apiDeleteItem(id)
      setMyItems(prev => prev.filter(i => i.id !== id))
      showToast('삭제되었습니다.')
      onChanged?.()
    } catch (e) {
      showToast(e.message || '삭제 실패', 'warn')
    }
  }

  const toggleLost = async (id) => {
    if (openLost === id) return setOpenLost(null)
    setOpenLost(id)
    try {
      const data = await fetchLostMatches(id)
      setMatches(m => ({ ...m, [id]: data.matches }))
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const handleCloseLost = async (id) => {
    if (!confirm('분실 신고를 종료할까요? 더 이상 매칭 알림을 받지 않습니다.')) return
    try {
      await closeLostReport(id)
      setLostReports(prev => prev.map(r => r.id === id ? { ...r, status: 'closed' } : r))
      showToast('분실 신고를 종료했어요.')
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  useEffect(() => {
    if (!user) return
    loadAll()
  }, [user?.id])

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
                <span style={{ marginLeft: 8, color: 'var(--gold)', fontSize: 11 }}>🪙 {(user?.points ?? 0).toLocaleString()}P</span>
                <span style={{ marginLeft: 6, color: 'var(--warm)', fontSize: 11 }}>🌡 {Number(user?.trust_temp ?? 36.5).toFixed(1)}°</span>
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
            { key: 'lost', label: '내 분실 신고', count: lostReports.length },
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
          {tab === 'lost' && !loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button onClick={onLost} style={{ padding: 10, borderRadius: 10, border: '2px dashed var(--border)', background: 'transparent', color: 'var(--accent2)', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>
                + 새 분실 신고
              </button>
              {lostReports.length === 0 && (
                <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--muted)' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🙋</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>등록한 분실 신고가 없습니다</div>
                </div>
              )}
              {lostReports.map(r => (
                <div key={r.id} style={{ background: 'var(--surface2)', border: `1px solid ${openLost === r.id ? 'rgba(252,108,154,0.4)' : 'var(--border)'}`, borderRadius: 12, overflow: 'hidden' }}>
                  <div onClick={() => toggleLost(r.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, cursor: 'pointer' }}>
                    <div style={{ fontSize: 24 }}>{EMOJI_MAP[r.category] || '📦'}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>{r.title}</span>
                        <span style={{
                          fontSize: 10, padding: '2px 7px', borderRadius: 99, fontWeight: 700,
                          background: r.status === 'open' ? 'rgba(252,108,154,0.15)' : 'rgba(124,108,252,0.15)',
                          color: r.status === 'open' ? 'var(--accent2)' : 'var(--accent)',
                        }}>{r.status === 'open' ? '찾는 중' : '종료'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                        📍 {r.location_name} · {new Date(r.lost_date).toLocaleDateString('ko-KR')} 분실
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: r.match_count ? 'var(--accent3)' : 'var(--muted)' }}>매칭 {r.match_count}건</div>
                      {r.best_score && <div style={{ fontSize: 11, color: 'var(--muted)' }}>최고 {r.best_score}%</div>}
                    </div>
                  </div>
                  {openLost === r.id && (
                    <div style={{ padding: '0 14px 14px' }}>
                      {matches[r.id] ? (
                        <MatchList matches={matches[r.id]} onDetail={onDetail} />
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--muted)', padding: 10 }}>매칭 결과 불러오는 중...</div>
                      )}
                      {r.status === 'open' && (
                        <button onClick={() => handleCloseLost(r.id)} style={{ marginTop: 10, width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>
                          찾았어요 / 신고 종료
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : loading ? (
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
                        {item.status === 'active' ? '보관 중' : item.status === 'resolved' ? '해결 완료' : item.status === 'hidden' ? '숨김(신고)' : '삭제됨'}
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
                    {tab === 'mine' && item.status === 'active' && (
                      <button onClick={() => onEdit(item)} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>
                        수정
                      </button>
                    )}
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