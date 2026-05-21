import { useState } from 'react'
import { sendCode, verifyCode, setToken, setUser } from '../lib/api'

export default function AuthModal({ onClose, onLogin, showToast }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSend = async () => {
    const clean = phone.replace(/-/g, '')
    if (!/^010\d{8}$/.test(clean)) return showToast('올바른 번호를 입력하세요.', 'warn')
    setLoading(true)
    try {
      const res = await sendCode(clean)
      setSent(true)
      showToast('인증번호를 발송했습니다.')
      // 개발 환경에서 코드 자동 입력
      if (res.code) setCode(res.code)
    } catch (e) {
      showToast(e.message, 'warn')
    } finally { setLoading(false) }
  }

  const handleVerify = async () => {
    if (code.length !== 6) return showToast('6자리 코드를 입력하세요.', 'warn')
    setLoading(true)
    try {
      const res = await verifyCode(phone.replace(/-/g, ''), code)
      setToken(res.token)
      setUser(res.user)
      onLogin(res.user, res.token)
    } catch (e) {
      showToast(e.message, 'warn')
    } finally { setLoading(false) }
  }

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(10px)', zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 18, width: '100%', maxWidth: 480,
        maxHeight: '90vh', overflowY: 'auto',
      }}>
        <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>🔐 본인 인증</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>인증 후 분실물 등록 및 채팅 이용 가능</div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* 단계 표시 */}
          <div style={{ display: 'flex', gap: 7 }}>
            {['본인 인증', '위치 인증', '검색 활성화'].map((label, i) => (
              <div key={label} style={{
                flex: 1, padding: 9, borderRadius: 10, textAlign: 'center', fontSize: 11,
                background: i === 0 ? 'rgba(124,108,252,0.1)' : 'var(--surface2)',
                border: i === 0 ? '1px solid rgba(124,108,252,0.4)' : '1px solid var(--border)',
                color: i === 0 ? 'var(--accent)' : 'var(--muted)',
              }}>
                <div style={{ fontSize: 16, marginBottom: 3 }}>
                  {i === 0 ? '📱' : i === 1 ? '📍' : '🔍'}
                </div>
                <div style={{ fontWeight: 600 }}>{label}</div>
              </div>
            ))}
          </div>

          {/* 전화번호 */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>휴대폰 번호</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="01012345678"
                style={{ flex: 1, padding: '9px 12px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 9, color: 'var(--text)', fontSize: 13, fontFamily: 'Noto Sans KR, sans-serif', outline: 'none' }}
              />
              <button onClick={handleSend} disabled={loading} style={{
                padding: '9px 16px', borderRadius: 9, border: 'none',
                background: 'var(--accent)', color: '#fff', fontSize: 13,
                fontWeight: 600, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif', whiteSpace: 'nowrap',
              }}>
                {loading ? '발송 중...' : sent ? '재발송' : '인증번호 발송'}
              </button>
            </div>
          </div>

          {sent && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>인증번호 6자리</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000" maxLength={6}
                  style={{ flex: 1, padding: '9px 12px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 9, color: 'var(--text)', fontSize: 18, fontFamily: 'Space Mono, monospace', outline: 'none', textAlign: 'center', letterSpacing: 4 }}
                />
                <button onClick={handleVerify} disabled={loading} style={{
                  padding: '9px 16px', borderRadius: 9, border: 'none',
                  background: 'var(--accent)', color: '#fff', fontSize: 13,
                  fontWeight: 600, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
                }}>
                  {loading ? '확인 중...' : '확인'}
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 5 }}>인증번호는 5분간 유효합니다.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}