import { useState } from 'react'
import { getCurrentPosition, updateLocation } from '../lib/api'

export default function Hero({ user, onRegister, onLost, onPoints, totalItems, nearMode, onLocated, onUserUpdate, showToast }) {
  const [locating, setLocating] = useState(false)

  // 위치 인증 → 서버에 저장 → 거리순 정렬
  const handleLocate = async () => {
    if (nearMode) { onLocated(false); showToast('최신순으로 정렬합니다.'); return }
    setLocating(true)
    try {
      const { lat, lng } = await getCurrentPosition()
      if (user) { await updateLocation(lat, lng); onUserUpdate() }
      sessionStorage.setItem('pos', JSON.stringify({ lat, lng }))
      onLocated(true)
      showToast('📍 위치 인증 완료! 가까운 습득물부터 보여드려요.')
    } catch (e) {
      showToast(e.message, 'warn')
    } finally {
      setLocating(false)
    }
  }

  return (
    <div style={{ position: 'relative', padding: '36px 40px 28px', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse 60% 50% at 20% 50%, rgba(124,108,252,0.12) 0%, transparent 70%), radial-gradient(ellipse 40% 40% at 80% 30%, rgba(252,108,154,0.08) 0%, transparent 60%)',
      }} />
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.25,
        backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }} />

      <div style={{ position: 'relative', maxWidth: 680 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          padding: '5px 14px', borderRadius: 99,
          background: 'rgba(124,108,252,0.15)', border: '1px solid rgba(124,108,252,0.3)',
          fontSize: 12, color: 'var(--accent)', marginBottom: 20, fontWeight: 500,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent3)', animation: 'blink 1.5s infinite', display: 'inline-block' }} />
          실시간 업데이트 중 · 현재 {totalItems}건 등록됨
        </div>

        <h1 style={{ fontSize: 'clamp(30px, 5vw, 50px)', fontWeight: 900, lineHeight: 1.1, letterSpacing: -2, marginBottom: 16 }}>
          분실물, 이제<br />
          <em style={{
            fontStyle: 'normal',
            background: 'linear-gradient(135deg, var(--accent), var(--accent2) 60%, var(--accent3))',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            빠르게 찾으세요
          </em>
        </h1>

        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.7, maxWidth: 500, marginBottom: 26, fontWeight: 300 }}>
          습득자가 등록하면 실시간으로 반영되고, 분실 신고와 비슷한 물건은 자동으로 매칭해 알려드려요. 물건을 돌려주면{' '}
          <strong style={{ color: 'var(--gold)' }}>포인트</strong>와{' '}
          <strong style={{ color: 'var(--warm)' }}>신뢰 온도</strong>가 올라가요.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={onRegister} style={{
            padding: '11px 24px', borderRadius: 10, border: 'none',
            background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            📦 습득물 등록하기
          </button>
          
          <button onClick={onLost} style={{
            padding: '11px 24px', borderRadius: 10,
            border: '1px solid rgba(252,108,154,0.4)', background: 'rgba(252,108,154,0.08)',
            color: 'var(--accent2)', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
          }}>
            🙋 잃어버렸어요
          </button>

          <button onClick={handleLocate} disabled={locating} style={{
            padding: '11px 24px', borderRadius: 10,
            border: `1px solid ${nearMode ? 'var(--accent3)' : 'var(--border)'}`,
            background: nearMode ? 'rgba(108,252,208,0.08)' : 'transparent',
            color: nearMode ? 'var(--accent3)' : 'var(--text)', fontSize: 14, fontWeight: 500,
            cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
          }}>
            {locating ? '📍 위치 확인 중...' : nearMode ? '📍 내 주변순 정렬 중 (해제)' : '📍 위치 인증 후 검색'}
          </button>

        </div>

        <div onClick={onPoints} style={{
          display: 'inline-flex', alignItems: 'center', gap: 10,
          padding: '10px 16px', borderRadius: 10, marginTop: 16,
          background: 'linear-gradient(135deg, rgba(245,200,66,0.12), rgba(245,200,66,0.04))',
          border: '1px solid rgba(245,200,66,0.25)',
          fontSize: 12, color: 'var(--gold)', cursor: 'pointer',
        }}>
          🪙 <strong>등록 100P + 반환 완료 200P 적립!</strong> &nbsp;·&nbsp; 포인트로 프리미엄 기능 이용하기 →
        </div>
      </div>
    </div>
  )
}