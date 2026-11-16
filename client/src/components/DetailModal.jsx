const EMOJI_MAP = {
  '지갑·카드': '👝', '전자기기': '📱',
  '가방·파우치': '👜', '열쇠': '🔑',
  '의류·액세서리': '👗', '기타': '📦',
}

import { useEffect, useState } from 'react'
import { fetchItem, addBookmark, removeBookmark, deleteItem, reportItem, fetchReportReasons } from '../lib/api'

export default function DetailModal({ item: initial, onClose, onChat, onEdit, onDeleted, onNeedAuth, onChanged, user, showToast }) {
  const [item, setItem] = useState(initial)
  const [imgIdx, setImgIdx] = useState(0)
  const [reportOpen, setReportOpen] = useState(false)
  const [reasons, setReasons] = useState([])
  const [reason, setReason] = useState('')
  const [reportText, setReportText] = useState('')

  // 최신 상태(북마크 여부 등) 다시 조회
  useEffect(() => {
    fetchItem(initial.id).then(setItem).catch(() => {})
  }, [initial.id])

  const isOwner = user && item.user_id === user.id
  const isActive = item.status === 'active'

  const toggleBookmark = async () => {
    if (!user) return onNeedAuth()
    try {
      if (item.is_bookmarked) await removeBookmark(item.id)
      else await addBookmark(item.id)
      const next = !item.is_bookmarked
      setItem(i => ({ ...i, is_bookmarked: next }))
      onChanged?.({ is_bookmarked: next })
      showToast(next ? '🔖 게시물을 저장했어요.' : '저장을 취소했어요.')
    } catch (e) { showToast(e.message, 'warn') }
  }

  const handleDelete = async () => {
    if (!confirm('이 게시물을 삭제할까요?')) return
    try {
      await deleteItem(item.id)
      showToast('삭제되었습니다.')
      onDeleted()
    } catch (e) { showToast(e.message, 'warn') }
  }

  const openReport = async () => {
    if (!user) return onNeedAuth()
    if (!reasons.length) {
      try { setReasons(await fetchReportReasons()) } catch { /* 무시 */ }
    }
    setReportOpen(o => !o)
  }

  const submitReport = async () => {
    if (!reason) return showToast('신고 사유를 선택하세요.', 'warn')
    try {
      const res = await reportItem(item.id, reason, reportText)
      showToast(res.hidden ? '신고가 접수되어 게시물이 숨김 처리되었습니다.' : '🚨 신고가 접수되었습니다.')
      setReportOpen(false)
      if (res.hidden) onDeleted()
    } catch (e) { showToast(e.message, 'warn') }
  }

  const images = item.images || []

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
            <div style={{ fontSize: 18, fontWeight: 800 }}>{EMOJI_MAP[item.category] || '📦'} {item.title}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
              {item.location_name} · {new Date(item.found_date).toLocaleDateString('ko-KR')} 습득
            </div>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 14 }}>✕</button>
        </div>

        <div style={{ padding: '16px 24px 24px' }}>
          {/* 이미지 */}
          <div style={{ width: '100%', height: 160, background: 'var(--surface2)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56, marginBottom: 14, border: '1px solid var(--border)', overflow: 'hidden' }}>
            {images.length
              ? <img src={images[imgIdx]} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : EMOJI_MAP[item.category] || '📦'
            }
          </div>
          {images.length > 1 && (
            <div style={{ display: 'flex', gap: 6, marginTop: -6, marginBottom: 14 }}>
              {images.map((src, i) => (
                <img key={src} src={src} alt="" onClick={() => setImgIdx(i)} style={{
                  width: 44, height: 44, objectFit: 'cover', borderRadius: 7, cursor: 'pointer',
                  border: `2px solid ${i === imgIdx ? 'var(--accent)' : 'var(--border)'}`,
                }} />
              ))}
            </div>
          )}

          {/* 상세 정보 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
            {[
              ['습득 일시', new Date(item.found_date).toLocaleDateString('ko-KR')],
              ['습득 장소', item.location_name],
              ['카테고리', item.category],
              ['보관 장소', item.storage_place || '미기재'],
              ['습득자', `${item.finder_nickname || '익명'}${item.finder_badge ? ' ✅ 신뢰 인증' : ''} · ${Number(item.trust_temp ?? 36.5).toFixed(1)}°`],
              ['상태', item.status === 'resolved' ? '✅ 반환 완료' : '📦 보관 중'],
            ].map(([label, value]) => (
              <div key={label} style={{ padding: 10, background: 'var(--surface2)', borderRadius: 9, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 3 }}>{label}</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
              </div>
            ))}
          </div>

          {item.description && (
            <div style={{ padding: 10, background: 'var(--surface2)', borderRadius: 9, border: '1px solid var(--border)', fontSize: 12, color: 'var(--muted)', lineHeight: 1.7, marginBottom: 14 }}>
              {item.description}
            </div>
          )}

          {item.hashtags?.length > 0 && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 18 }}>
              {item.hashtags.map(t => (
                <span key={t} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 5, background: 'rgba(124,108,252,0.12)', color: 'var(--accent)', fontWeight: 500 }}>{t}</span>
              ))}
            </div>
          )}

          {/* 신고 폼 */}
          {reportOpen && (
            <div style={{ padding: 12, marginBottom: 14, borderRadius: 10, background: 'rgba(252,108,154,0.06)', border: '1px solid rgba(252,108,154,0.3)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent2)', marginBottom: 8 }}>🚨 게시물 신고</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {reasons.map(r => (
                  <span key={r} onClick={() => setReason(r)} style={{
                    padding: '4px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer',
                    border: `1px solid ${reason === r ? 'var(--accent2)' : 'var(--border)'}`,
                    color: reason === r ? 'var(--accent2)' : 'var(--muted)',
                  }}>{r}</span>
                ))}
              </div>
              <textarea value={reportText} onChange={e => setReportText(e.target.value)} maxLength={500} placeholder="상세 내용 (선택)"
                style={{ width: '100%', padding: '8px 10px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 12, fontFamily: 'Noto Sans KR, sans-serif', outline: 'none', resize: 'vertical', minHeight: 50 }} />
              <button onClick={submitReport} style={{ marginTop: 8, width: '100%', padding: 9, borderRadius: 8, border: 'none', background: 'var(--accent2)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>신고 접수</button>
            </div>
          )}

          {/* 보조 버튼 */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <button onClick={toggleBookmark} style={{
              flex: 1, padding: '8px 0', borderRadius: 9, fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
              border: `1px solid ${item.is_bookmarked ? 'var(--gold)' : 'var(--border)'}`,
              background: item.is_bookmarked ? 'rgba(245,200,66,0.1)' : 'transparent',
              color: item.is_bookmarked ? 'var(--gold)' : 'var(--muted)',
            }}>{item.is_bookmarked ? '★ 저장됨' : '☆ 저장'}</button>
            {isOwner ? (
              <>
                {isActive && (
                  <button onClick={() => onEdit(item)} style={{ flex: 1, padding: '8px 0', borderRadius: 9, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>✏️ 수정</button>
                )}
                <button onClick={handleDelete} style={{ flex: 1, padding: '8px 0', borderRadius: 9, border: '1px solid rgba(252,108,154,0.3)', background: 'transparent', color: 'var(--accent2)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>🗑 삭제</button>
              </>
            ) : (
              <button onClick={openReport} style={{ flex: 1, padding: '8px 0', borderRadius: 9, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>🚨 신고</button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isOwner || !isActive ? '1fr' : '1fr 1fr', gap: 10 }}>
            <button onClick={onClose} style={{ padding: '11px 24px', borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', fontSize: 14, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>← 목록으로</button>
            {!isOwner && isActive && (
              <button onClick={onChat} style={{ padding: '11px 24px', borderRadius: 10, border: 'none', background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>💬 채팅으로 연락</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}