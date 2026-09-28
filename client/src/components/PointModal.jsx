import { useEffect, useState } from 'react'
import { fetchPoints, usePoints as spendPoints } from '../lib/api'

export default function PointModal({ onClose, userPoints, onUpdated, showToast }) {
  const [history, setHistory] = useState([])

  const loadHistory = () => fetchPoints().then(d => setHistory(d.history)).catch(() => {})
  useEffect(() => { loadHistory() }, [])

  const handleUse = async (item, cost) => {
    if (userPoints < cost) return showToast(`포인트 부족 (${cost}P 필요)`, 'warn')
    if (!confirm(`"${item}" 기능을 ${cost}P로 이용하시겠어요?`)) return
    try {
      await spendPoints(item)
      showToast(`${item} 사용 완료!`)
      onUpdated()
      loadHistory()
    } catch (e) {
      showToast(e.message, 'warn')
    }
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
            {[['📌','게시물 상단 노출',300],['✅','신뢰 인증 뱃지',500],['📡','지역 알림 확장',200],['☕','커피 쿠폰 교환',1000]].map(([icon,name,cost]) => (
              <div key={name} onClick={() => handleUse(name, cost)} style={{ padding: '14px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface2)', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s' }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>{icon}</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{name}</div>
                <div style={{ fontSize: 11, color: 'var(--gold)', marginTop: 3, fontFamily: 'Space Mono, monospace' }}>{cost.toLocaleString()}P</div>
              </div>
            ))}
          </div>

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
