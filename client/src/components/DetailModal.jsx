const EMOJI_MAP = {
  '지갑·카드': '👝', '전자기기': '📱',
  '가방·파우치': '👜', '열쇠': '🔑',
  '의류·액세서리': '👗', '기타': '📦',
}

export default function DetailModal({ item, onClose, onChat, user }) {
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
            {item.images?.[0]
              ? <img src={item.images[0]} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : EMOJI_MAP[item.category] || '📦'
            }
          </div>

          {/* 상세 정보 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
            {[
              ['습득 일시', new Date(item.found_date).toLocaleDateString('ko-KR')],
              ['습득 장소', item.location_name],
              ['카테고리', item.category],
              ['보관 장소', item.storage_place || '미기재'],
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button onClick={onClose} style={{ padding: '11px 24px', borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', fontSize: 14, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>← 목록으로</button>
            <button onClick={onChat} style={{ padding: '11px 24px', borderRadius: 10, border: 'none', background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>💬 채팅으로 연락</button>
          </div>
        </div>
      </div>
    </div>
  )
}