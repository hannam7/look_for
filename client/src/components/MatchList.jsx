const EMOJI_MAP = {
  '지갑·카드': '👝', '전자기기': '📱',
  '가방·파우치': '👜', '열쇠': '🔑',
  '의류·액세서리': '👗', '기타': '📦',
}

const DETAIL_LABELS = [
  ['category', '카테고리', 30],
  ['hashtag', '해시태그', 20],
  ['keyword', '키워드', 20],
  ['date', '날짜', 15],
  ['location', '위치', 15],
]

const scoreColor = (s) => (s >= 70 ? 'var(--accent3)' : s >= 55 ? 'var(--gold)' : 'var(--accent)')

// 매칭된 습득물 목록 (점수 + 항목별 근거)
export default function MatchList({ matches, onDetail }) {
  if (!matches?.length) {
    return (
      <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--muted)' }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>🔎</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>아직 비슷한 습득물이 없어요</div>
        <div style={{ fontSize: 12, marginTop: 4 }}>새 습득물이 등록되면 자동으로 비교해서 알려드릴게요.</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {matches.map(m => (
        <div key={m.id} onClick={() => onDetail(m)} style={{
          padding: 12, borderRadius: 12, cursor: 'pointer',
          background: 'var(--surface2)', border: '1px solid var(--border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, overflow: 'hidden', flexShrink: 0 }}>
              {m.images?.[0] ? <img src={m.images[0]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : EMOJI_MAP[m.category] || '📦'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                📍 {m.location_name}
                {m.score_detail?.distance_km != null && ` (${m.score_detail.distance_km}km)`}
                {' · '}{new Date(m.found_date).toLocaleDateString('ko-KR')} 습득
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontFamily: 'Space Mono, monospace', fontSize: 20, fontWeight: 700, color: scoreColor(m.score) }}>{m.score}%</div>
              <div style={{ fontSize: 10, color: 'var(--muted)' }}>일치도</div>
            </div>
          </div>
          {m.score_detail && (
            <div style={{ display: 'flex', gap: 4, marginTop: 9 }}>
              {DETAIL_LABELS.map(([key, label, max]) => (
                <div key={key} style={{ flex: max }} title={`${label} ${m.score_detail[key] || 0}/${max}`}>
                  <div style={{ height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${((m.score_detail[key] || 0) / max) * 100}%`, background: scoreColor(m.score) }} />
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--muted)', marginTop: 3, textAlign: 'center' }}>{label} {m.score_detail[key] || 0}</div>
                </div>
              ))}
            </div>
          )}
          {m.score_detail?.color < 0 && (
            <div style={{ fontSize: 10, color: 'var(--accent2)', marginTop: 6 }}>색상이 달라 {m.score_detail.color}점</div>
          )}
        </div>
      ))}
    </div>
  )
}
