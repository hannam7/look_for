import { useState } from 'react'
import { createLostReport, getCurrentPosition } from '../lib/api'
import MatchList from './MatchList'

const CATS = ['지갑·카드', '전자기기', '가방·파우치', '열쇠', '의류·액세서리', '기타']

// Enter를 누르지 않고 입력창에 남아 있는 해시태그도 함께 저장
const withPendingTag = (tags, input) => {
  const t = input.trim().replace(/,/g, '')
  if (!t) return tags
  const f = t.startsWith('#') ? t : '#' + t
  return tags.includes(f) || tags.length >= 10 ? tags : [...tags, f]
}

export default function LostReportModal({ onClose, showToast, onDetail, onOpenMyPage }) {
  const [form, setForm] = useState({
    title: '', description: '', category: '',
    lost_date: new Date().toLocaleDateString('sv-SE'),
    location_name: '', hashtags: [], lat: null, lng: null,
  })
  const [tagInput, setTagInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [locating, setLocating] = useState(false)
  const [result, setResult] = useState(null) // 등록 후 매칭 결과

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleLocate = async () => {
    setLocating(true)
    try {
      const { lat, lng } = await getCurrentPosition()
      setForm(f => ({ ...f, lat, lng }))
      showToast('📍 현재 위치를 분실 위치로 설정했어요.')
    } catch (e) {
      showToast(e.message, 'warn')
    } finally { setLocating(false) }
  }

  const handleTagKey = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      const tag = tagInput.trim().replace(/,/g, '')
      if (!tag) return
      const formatted = tag.startsWith('#') ? tag : '#' + tag
      if (!form.hashtags.includes(formatted) && form.hashtags.length < 10) set('hashtags', [...form.hashtags, formatted])
      setTagInput('')
    }
    if (e.key === 'Backspace' && !tagInput) set('hashtags', form.hashtags.slice(0, -1))
  }

  const submit = async () => {
    if (form.title.trim().length < 2 || !form.category || form.location_name.trim().length < 2)
      return showToast('제목·카테고리·분실 장소를 입력하세요.', 'warn')
    setLoading(true)
    try {
      const res = await createLostReport({ ...form, hashtags: withPendingTag(form.hashtags, tagInput) })
      setResult(res)
      showToast(res.matches.length ? `🔎 비슷한 습득물 ${res.matches.length}건을 찾았어요!` : '🙋 분실 신고 완료! 비슷한 물건이 등록되면 알려드릴게요.')
    } catch (e) {
      showToast(e.message, 'warn')
    } finally { setLoading(false) }
  }

  const inputStyle = { width: '100%', padding: '9px 12px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 9, color: 'var(--text)', fontSize: 13, fontFamily: 'Noto Sans KR, sans-serif', outline: 'none' }
  const labelStyle = { fontSize: 11, fontWeight: 700, color: 'var(--muted)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block' }

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(10px)', zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 18, width: '100%', maxWidth: 520,
        maxHeight: '90vh', overflowY: 'auto',
      }}>
        <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>🙋 분실 신고</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
              {result ? '매칭 결과' : '잃어버린 물건을 등록하면 비슷한 습득물을 자동으로 찾아드려요.'}
            </div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        {result ? (
          <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface2)', border: '1px solid var(--border)', fontSize: 13 }}>
              <div style={{ fontWeight: 700 }}>{result.title}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                {result.category} · 📍 {result.location_name} · {new Date(result.lost_date).toLocaleDateString('ko-KR')}
              </div>
            </div>

            <MatchList matches={result.matches} onDetail={(item) => { onClose(); onDetail(item) }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button onClick={onClose} style={{ padding: 11, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>닫기</button>
              <button onClick={onOpenMyPage} style={{ padding: 11, borderRadius: 10, border: 'none', background: 'var(--accent)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>내 분실 신고 보기</button>
            </div>
          </div>
        ) : (
          <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div>
              <label style={labelStyle}>무엇을 잃어버렸나요? *</label>
              <input style={inputStyle} placeholder="예: 갈색 가죽 반지갑" value={form.title} onChange={e => set('title', e.target.value)} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>분실 날짜 *</label>
                <input type="date" style={inputStyle} max={new Date().toLocaleDateString('sv-SE')} value={form.lost_date} onChange={e => set('lost_date', e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>카테고리 *</label>
                <select style={inputStyle} value={form.category} onChange={e => set('category', e.target.value)}>
                  <option value="">선택하세요</option>
                  {CATS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>분실 추정 장소 *</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input style={inputStyle} placeholder="예: 교대역 근처" value={form.location_name} onChange={e => set('location_name', e.target.value)} />
                <button type="button" onClick={handleLocate} disabled={locating} style={{
                  flexShrink: 0, padding: '0 12px', borderRadius: 9, cursor: 'pointer', fontSize: 12,
                  fontFamily: 'Noto Sans KR, sans-serif', whiteSpace: 'nowrap',
                  border: `1px solid ${form.lat != null ? 'var(--accent3)' : 'var(--border)'}`,
                  background: form.lat != null ? 'rgba(108,252,208,0.08)' : 'var(--surface2)',
                  color: form.lat != null ? 'var(--accent3)' : 'var(--muted)',
                }}>{locating ? '확인 중...' : form.lat != null ? '📍 좌표 저장됨' : '📍 현재 위치'}</button>
              </div>
            </div>

            <div>
              <label style={labelStyle}>특징</label>
              <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 68 }} placeholder="색상, 브랜드, 안에 들어있던 물건 등" value={form.description} onChange={e => set('description', e.target.value)} />
            </div>

            <div>
              <label style={labelStyle}>해시태그</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 9, minHeight: 42, alignItems: 'center' }}>
                {form.hashtags.map(t => (
                  <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 6, background: 'rgba(252,108,154,0.15)', border: '1px solid rgba(252,108,154,0.3)', color: 'var(--accent2)', fontSize: 12, fontWeight: 600 }}>
                    {t}
                    <button onClick={() => set('hashtags', form.hashtags.filter(h => h !== t))} style={{ border: 'none', background: 'transparent', color: 'var(--accent2)', cursor: 'pointer', fontSize: 12, opacity: 0.7, padding: 0 }}>×</button>
                  </span>
                ))}
                <input
                  value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={handleTagKey}
                  placeholder={form.hashtags.length === 0 ? '예: 지갑, 갈색 (Enter)' : ''}
                  style={{ border: 'none', background: 'transparent', color: 'var(--text)', fontSize: 13, outline: 'none', flex: 1, minWidth: 80, fontFamily: 'Noto Sans KR, sans-serif' }}
                />
              </div>
            </div>

            <div style={{ padding: 12, background: 'rgba(124,108,252,0.08)', border: '1px solid rgba(124,108,252,0.2)', borderRadius: 10, fontSize: 12, color: 'var(--accent)', lineHeight: 1.6 }}>
              🔎 카테고리 · 해시태그 · 키워드 · 날짜 · 위치를 비교해 유사도 50% 이상인 습득물을 찾아드려요.
              나중에 비슷한 물건이 등록되어도 알림을 보내드립니다.
            </div>

            <button onClick={submit} disabled={loading} style={{
              width: '100%', padding: 12, borderRadius: 10, border: 'none',
              background: 'linear-gradient(135deg, var(--accent2), var(--accent))',
              color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              {loading ? '매칭 중...' : '🔎 신고하고 매칭 결과 보기'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
