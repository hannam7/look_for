import { useState } from 'react'

export default function NicknameModal({ onSave }) {
  const [nickname, setNickname] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    if (nickname.trim().length < 1) {
      setError('닉네임을 입력해주세요.')
      return
    }
    if (nickname.trim().length > 20) {
      setError('닉네임은 20자 이내로 입력해주세요.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/api/auth/nickname`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ nickname: nickname.trim() }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      localStorage.setItem('user', JSON.stringify(data))
      onSave(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(10px)',
      zIndex: 300,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 18,
        width: '100%', maxWidth: 400,
        padding: '32px 28px',
        textAlign: 'center',
      }}>
        {/* 아이콘 */}
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'rgba(124,108,252,0.15)',
          border: '2px solid rgba(124,108,252,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 28, margin: '0 auto 16px',
        }}>
          👤
        </div>

        {/* 타이틀 */}
        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
          닉네임을 설정해주세요
        </div>
        <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 24 }}>
          다른 사용자에게 보여지는 이름이에요
        </div>

        {/* 입력 */}
        <input
          value={nickname}
          onChange={e => { setNickname(e.target.value); setError('') }}
          onKeyDown={e => e.key === 'Enter' && handleSave()}
          placeholder="닉네임 입력 (1~20자)"
          maxLength={20}
          autoFocus
          style={{
            width: '100%', padding: '12px 16px',
            background: 'var(--surface2)',
            border: `1px solid ${error ? 'var(--accent2)' : 'var(--border)'}`,
            borderRadius: 10, color: 'var(--text)',
            fontSize: 15, fontFamily: 'Noto Sans KR, sans-serif',
            outline: 'none', marginBottom: 8,
            textAlign: 'center',
          }}
        />

        {/* 글자 수 */}
        <div style={{
          fontSize: 11, color: nickname.length > 18 ? 'var(--accent2)' : 'var(--muted)',
          marginBottom: error ? 6 : 16, textAlign: 'right',
        }}>
          {nickname.length}/20
        </div>

        {/* 에러 */}
        {error && (
          <div style={{
            fontSize: 12, color: 'var(--accent2)',
            marginBottom: 12, padding: '8px 12px',
            background: 'rgba(252,108,154,0.1)',
            border: '1px solid rgba(252,108,154,0.2)',
            borderRadius: 8,
          }}>
            {error}
          </div>
        )}

        {/* 버튼 */}
        <button
          onClick={handleSave}
          disabled={loading || nickname.trim().length === 0}
          style={{
            width: '100%', padding: '13px',
            borderRadius: 10, border: 'none',
            background: nickname.trim().length > 0
              ? 'linear-gradient(135deg, var(--accent), #9585ff)'
              : 'var(--surface2)',
            color: nickname.trim().length > 0 ? '#fff' : 'var(--muted)',
            fontSize: 14, fontWeight: 700,
            cursor: nickname.trim().length > 0 ? 'pointer' : 'not-allowed',
            fontFamily: 'Noto Sans KR, sans-serif',
            transition: 'all 0.2s',
          }}
        >
          {loading ? '저장 중...' : '✅ 닉네임 저장하기'}
        </button>
      </div>
    </div>
  )
}