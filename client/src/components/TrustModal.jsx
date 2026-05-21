export default function TrustModal({ onClose, userTemp }) {
  const pct = Math.min(100, Math.max(0, (userTemp - 35) / 8 * 100))
  const color = userTemp >= 39.5 ? '#ff6b35' : userTemp >= 37.5 ? '#f5c842' : '#6cbcfc'
  const label = userTemp >= 39.5 ? '열정적인 이웃 🔥' : userTemp >= 37.5 ? '따뜻한 이웃 🌿' : '성장 중인 이웃 ❄️'

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(10px)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, width: '100%', maxWidth: 440, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between' }}>
          <div><div style={{ fontSize: 18, fontWeight: 800 }}>🌡 신뢰 온도</div><div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>활동 기반으로 계산됩니다</div></div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>
        <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ textAlign: 'center', padding: 24, borderRadius: 14, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
            <div style={{ fontFamily: 'Space Mono, monospace', fontSize: 56, fontWeight: 700, color, lineHeight: 1 }}>{userTemp.toFixed(1)}°</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>{label}</div>
            <div style={{ width: '100%', height: 10, background: 'var(--border)', borderRadius: 99, overflow: 'hidden', margin: '14px 0 6px' }}>
              <div style={{ height: '100%', borderRadius: 99, width: `${pct}%`, background: 'linear-gradient(90deg, #6cbcfc, #f5c842, #ff6b35)', transition: 'width 1.2s' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--muted)' }}>
              <span>❄️ 36°</span><span>따뜻함</span><span>🔥 42°+</span>
            </div>
          </div>

          <div style={{ padding: 12, background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>온도 계산 방식</div>
            <div style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
              시작 온도는 <strong style={{ color: 'var(--text)' }}>36.5°</strong> 입니다.<br />
              반환 완료 <span style={{ color: 'var(--accent3)' }}>+0.5°</span> · 5점 후기 <span style={{ color: 'var(--accent3)' }}>+0.3°</span><br />
              신고 1회 <span style={{ color: 'var(--accent2)' }}>-0.5°</span> · 허위 등록 <span style={{ color: 'var(--accent2)' }}>-2.0°</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}