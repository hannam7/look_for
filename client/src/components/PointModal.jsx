import { useEffect, useState } from 'react'
import { fetchPoints, fetchMyItems, usePoints as spendPoints } from '../lib/api'

const SHOP = [
  { icon: '📌', name: '게시물 상단 노출', cost: 300, desc: '내 게시물 7일간 맨 위에' },
  { icon: '✅', name: '신뢰 인증 뱃지', cost: 500, desc: '닉네임 옆 인증 표시' },
  { icon: '📡', name: '지역 알림 확장', cost: 200, soon: true },
  { icon: '☕', name: '커피 쿠폰 교환', cost: 1000, soon: true },
]

export default function PointModal({ onClose, userPoints, hasBadge, onUpdated, showToast }) {
  const [history, setHistory] = useState([])
  const [myItems, setMyItems] = useState(null) // 상단 노출할 게시물 선택 중이면 배열

  const loadHistory = () => fetchPoints().then(d => setHistory(d.history)).catch(() => {})
  useEffect(() => { loadHistory() }, [])

  const spend = async (name, cost, itemId) => {
    if (userPoints < cost) return showToast(`포인트 부족 (${cost}P 필요)`, 'warn')
    try {
      await spendPoints(name, itemId)
      showToast(`${name} 사용 완료!`)
      setMyItems(null)
      onUpdated()
      loadHistory()
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const handleUse = async ({ name, cost, soon }) => {
    if (soon) return showToast(`${name}은(는) 준비 중인 기능이에요.`, 'warn')
    if (userPoints < cost) return showToast(`포인트 부족 (${cost}P 필요)`, 'warn')
    if (name === '신뢰 인증 뱃지') {
      if (hasBadge) return showToast('이미 신뢰 인증 뱃지를 보유하고 있어요.', 'warn')
      if (!confirm(`"${name}"을 ${cost}P로 구매하시겠어요?`)) return
      return spend(name, cost)
    }
    // 게시물 상단 노출: 보관 중인 내 게시물 선택
    try {
      const items = (await fetchMyItems()).filter(i => i.status === 'active')
      if (!items.length) return showToast('상단에 노출할 보관 중 게시물이 없어요.', 'warn')
      setMyItems(items)
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const boost = (item) => {
    if (!confirm(`"${item.title}"을 300P로 7일간 상단에 노출할까요?`)) return
    spend('게시물 상단 노출', 300, item.id)
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(10px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between' }}>
          <div><div style={{ fontSize: 18, fontWeight: 800 }}>🪙 포인트 센터</div><div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>착한 습득자를 위한 리워드</div></div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>
        <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 잔액 */}
          <div style={{ background: 'linear-gradient(135deg, rgba(245,200,66,0.12), rgba(245,200,66,0.03))', border: '1px solid rgba(245,200,66,0.2)', borderRadius: 14, padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>내 포인트 잔액</div>
            <div style={{ fontFamily: 'Space Mono, monospace', fontSize: 42, fontWeight: 700, color: 'var(--gold)', lineHeight: 1 }}>{userPoints.toLocaleString()}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>P (≈ {userPoints.toLocaleString()}원 상당)</div>
          </div>

          {/* 등급 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
            {[['🌱','새싹','0~499P'], ['🌿','도우미','500~1999P'], ['🏆','히어로','2000P~']].map(([icon, name, req], i) => {
              const active = (i === 0 && userPoints < 500) || (i === 1 && userPoints >= 500 && userPoints < 2000) || (i === 2 && userPoints >= 2000)
              return (
                <div key={name} style={{ padding: '12px 8px', borderRadius: 10, textAlign: 'center', border: `1px solid ${active ? 'rgba(245,200,66,0.4)' : 'var(--border)'}`, background: active ? 'rgba(245,200,66,0.08)' : 'var(--surface2)' }}>
                  <div style={{ fontSize: 22, marginBottom: 5 }}>{icon}</div>
                  <div style={{ fontSize: 11, fontWeight: 700 }}>{name}</div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>{req}{active ? ' ✓' : ''}</div>
                </div>
              )
            })}
          </div>

          {/* 사용처 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {SHOP.map(it => {
              const owned = it.name === '신뢰 인증 뱃지' && hasBadge
              return (
                <div key={it.name} onClick={() => handleUse(it)} style={{ padding: '14px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface2)', cursor: it.soon ? 'default' : 'pointer', textAlign: 'center', transition: 'all 0.2s', opacity: it.soon ? 0.45 : 1 }}>
                  <div style={{ fontSize: 24, marginBottom: 6 }}>{it.icon}</div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{it.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--gold)', marginTop: 3, fontFamily: 'Space Mono, monospace' }}>
                    {it.soon ? '준비 중' : owned ? '보유 중' : `${it.cost.toLocaleString()}P`}
                  </div>
                  {it.desc && !it.soon && <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 3 }}>{it.desc}</div>}
                </div>
              )
            })}
          </div>

          {/* 상단 노출할 게시물 선택 */}
          {myItems && (
            <div style={{ border: '1px solid rgba(245,200,66,0.35)', borderRadius: 12, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>📌 상단에 노출할 게시물 선택</div>
                <button onClick={() => setMyItems(null)} style={{ border: 'none', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 12 }}>취소</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {myItems.map(i => (
                  <button key={i.id} onClick={() => boost(i)} style={{ textAlign: 'left', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', cursor: 'pointer', fontSize: 12, fontFamily: 'Noto Sans KR, sans-serif' }}>
                    {i.title}
                    {i.boosted_until && new Date(i.boosted_until) > new Date() && (
                      <span style={{ color: 'var(--gold)', marginLeft: 6 }}>· {new Date(i.boosted_until).toLocaleDateString('ko-KR')}까지 노출 중 (연장)</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 적립 · 사용 내역 */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>📜 최근 내역</div>
            {history.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--muted)', padding: '10px 0' }}>아직 내역이 없어요. 습득물을 등록하면 100P가 적립돼요!</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 180, overflowY: 'auto' }}>
                {history.map(h => (
                  <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'var(--surface2)', fontSize: 12 }}>
                    <span>
                      {h.reason}
                      <span style={{ color: 'var(--muted)', marginLeft: 6, fontSize: 11 }}>{new Date(h.created_at).toLocaleDateString('ko-KR')}</span>
                    </span>
                    <span style={{ fontFamily: 'Space Mono, monospace', fontWeight: 700, color: h.amount >= 0 ? 'var(--gold)' : 'var(--accent2)' }}>
                      {h.amount !== 0 ? `${h.amount > 0 ? '+' : ''}${h.amount}P` : ''}
                      {Number(h.temp_delta) !== 0 && <span style={{ marginLeft: 6, color: Number(h.temp_delta) > 0 ? 'var(--accent3)' : 'var(--accent2)' }}>{Number(h.temp_delta) > 0 ? '+' : ''}{Number(h.temp_delta)}°</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
