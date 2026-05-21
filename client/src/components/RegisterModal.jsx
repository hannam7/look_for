import { useState, useRef } from 'react'
import { createItem, uploadImages } from '../lib/api'

const CATS = ['지갑·카드', '전자기기', '가방·파우치', '열쇠', '의류·액세서리', '기타']

export default function RegisterModal({ onClose, user, showToast, addPoints, addTemp, onSuccess, onNeedAuth }) {
  const [form, setForm] = useState({
    title: '', description: '', category: '',
    found_date: new Date().toISOString().split('T')[0],
    location_name: '', storage_place: '', hashtags: [],
  })
  const [tagInput, setTagInput] = useState('')
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(false)
  const fileRef = useRef()

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleFiles = (files) => {
    const arr = Array.from(files).slice(0, 5 - images.length)
    const previews = arr.map(file => ({ file, preview: URL.createObjectURL(file) }))
    setImages(prev => [...prev, ...previews])
  }

  const handleTagKey = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      const tag = tagInput.trim().replace(',', '')
      if (!tag) return
      const formatted = tag.startsWith('#') ? tag : '#' + tag
      if (!form.hashtags.includes(formatted)) set('hashtags', [...form.hashtags, formatted])
      setTagInput('')
    }
    if (e.key === 'Backspace' && !tagInput) set('hashtags', form.hashtags.slice(0, -1))
  }

  const submit = async () => {
    if (!user) { onClose(); onNeedAuth(); return }
    if (!form.title || !form.category || !form.location_name) return showToast('필수 항목을 입력하세요.', 'warn')
    setLoading(true)
    try {
      let imageUrls = []
      if (images.length) {
        imageUrls = await uploadImages(images.map(i => i.file))
      }
      const item = await createItem({ ...form, images: imageUrls })
      addPoints(100, '습득물 등록')
      addTemp(0.1)
      showToast('📦 등록 완료! +100P 적립!')
      onSuccess(item)
      onClose()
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
            <div style={{ fontSize: 18, fontWeight: 800 }}>📦 습득물 등록</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>등록 시 100P + 반환 완료 시 최대 400P 적립!</div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        <div style={{ padding: '16px 24px 24px', display: 'flex', flexDirection: 'column', gap: 13 }}>
          {/* 이미지 업로드 */}
          <div>
            <label style={labelStyle}>사진 (최대 5장)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {images.map((img, i) => (
                <div key={i} style={{ width: 72, height: 72, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)', position: 'relative' }}>
                  <img src={img.preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))} style={{ position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10, cursor: 'pointer' }}>✕</button>
                </div>
              ))}
              {images.length < 5 && (
                <button onClick={() => fileRef.current.click()} style={{ width: 72, height: 72, borderRadius: 10, border: '2px dashed var(--border)', background: 'transparent', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 11 }}>
                  <span style={{ fontSize: 20 }}>📸</span>추가
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />
          </div>

          <div>
            <label style={labelStyle}>제목 *</label>
            <input style={inputStyle} placeholder="예: 검은색 지갑, 에어팟 케이스" value={form.title} onChange={e => set('title', e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>습득 날짜 *</label>
              <input type="date" style={inputStyle} value={form.found_date} onChange={e => set('found_date', e.target.value)} />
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
            <label style={labelStyle}>습득 장소 *</label>
            <input style={inputStyle} placeholder="예: 강남역 2번 출구" value={form.location_name} onChange={e => set('location_name', e.target.value)} />
          </div>

          <div>
            <label style={labelStyle}>상세 설명</label>
            <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 68 }} placeholder="색상, 브랜드, 특이사항..." value={form.description} onChange={e => set('description', e.target.value)} />
          </div>

          <div>
            <label style={labelStyle}>해시태그</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 9, minHeight: 42, alignItems: 'center', cursor: 'text' }}>
              {form.hashtags.map(t => (
                <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 6, background: 'rgba(124,108,252,0.2)', border: '1px solid rgba(124,108,252,0.3)', color: 'var(--accent)', fontSize: 12, fontWeight: 600 }}>
                  {t}
                  <button onClick={() => set('hashtags', form.hashtags.filter(h => h !== t))} style={{ border: 'none', background: 'transparent', color: 'var(--accent)', cursor: 'pointer', fontSize: 12, opacity: 0.7, padding: 0 }}>×</button>
                </span>
              ))}
              <input
                value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={handleTagKey}
                placeholder={form.hashtags.length === 0 ? '태그 입력 후 Enter...' : ''}
                style={{ border: 'none', background: 'transparent', color: 'var(--text)', fontSize: 13, outline: 'none', flex: 1, minWidth: 80, fontFamily: 'Noto Sans KR, sans-serif' }}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>보관 장소</label>
            <input style={inputStyle} placeholder="예: 강남구청 분실물센터 / 본인 보관" value={form.storage_place} onChange={e => set('storage_place', e.target.value)} />
          </div>

          {/* 포인트 안내 */}
          <div style={{ padding: 12, background: 'rgba(245,200,66,0.08)', border: '1px solid rgba(245,200,66,0.2)', borderRadius: 10, fontSize: 12, color: 'var(--gold)' }}>
            🪙 등록 완료: <strong>+100P</strong> &nbsp;·&nbsp; 반환 확인: <strong>+200~400P</strong> &nbsp;·&nbsp; 신뢰 온도: <strong>+0.5°</strong>
          </div>

          <button onClick={submit} disabled={loading} style={{
            width: '100%', padding: 12, borderRadius: 10, border: 'none',
            background: 'linear-gradient(135deg, var(--accent), #9585ff)',
            color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
            fontFamily: 'Noto Sans KR, sans-serif',
          }}>
            {loading ? '등록 중...' : '🚀 실시간 등록하기 (+100P)'}
          </button>
        </div>
      </div>
    </div>
  )
}