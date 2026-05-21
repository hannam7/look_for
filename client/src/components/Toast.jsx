export default function Toast({ msg, type }) {
  const colors = {
    gold: { border: 'rgba(245,200,66,0.4)', color: 'var(--gold)' },
    warn: { border: 'rgba(252,108,154,0.4)', color: 'var(--accent2)' },
    '':   { border: 'rgba(108,252,208,0.3)', color: 'var(--accent3)' },
  }
  const c = colors[type] || colors['']
  return (
    <div style={{
      position: 'fixed', bottom: 26, left: '50%',
      transform: 'translateX(-50%)',
      padding: '11px 18px',
      background: 'var(--surface2)',
      border: `1px solid ${c.border}`,
      borderRadius: 12, fontSize: 13, fontWeight: 500,
      color: c.color, display: 'flex', alignItems: 'center', gap: 8,
      zIndex: 999, boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      whiteSpace: 'nowrap',
      animation: 'fadeIn 0.4s ease both',
    }}>
      {msg}
    </div>
  )
}