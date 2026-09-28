import { useEffect, useState } from 'react'
import { fetchNotifications, readAllNotifications, readNotification } from '../lib/api'

const ICONS = { match: '🔎', chat: '💬', resolved: '🎉', report: '⚠️' }

const timeAgo = (d) => {
  const m = Math.floor((Date.now() - new Date(d)) / 60000)
  if (m < 1) return '방금'
  if (m < 60) return `${m}분 전`
  if (m < 1440) return `${Math.floor(m / 60)}시간 전`
  return `${Math.floor(m / 1440)}일 전`
}

export default function NotificationPanel({ onClose, onRead, onOpenChat, onOpenLost }) {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchNotifications()
      .then(d => { setList(d.notifications); onRead(d.unread) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const readAll = async () => {
    await readAllNotifications().catch(() => {})
    setList(l => l.map(n => ({ ...n, read: true })))
    onRead(0)
  }

  const open = async (n) => {
    if (!n.read) {
      readNotification(n.id).catch(() => {})
      const next = list.map(x => (x.id === n.id ? { ...x, read: true } : x))
      setList(next)
      onRead(next.filter(x => !x.read).length)
    }
    if (n.type === 'chat') onOpenChat()
    else if (n.type === 'match') onOpenLost()
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 140 }} />
      <div style={{
        position: 'fixed', top: 70, right: 40, zIndex: 150, width: 340, maxHeight: 460,
        display: 'flex', flexDirection: 'column',
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14,
        boxShadow: '0 12px 40px rgba(0,0,0,0.5)', animation: 'fadeIn 0.2s ease both',
      }}>
        <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>🔔 알림</div>
          <button onClick={readAll} style={{ border: 'none', background: 'transparent', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>모두 읽음</button>
        </div>
        <div style={{ overflowY: 'auto', padding: 6 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 30, color: 'var(--muted)', fontSize: 13 }}>불러오는 중...</div>
          ) : list.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: 'var(--muted)', fontSize: 13 }}>새 알림이 없어요</div>
          ) : list.map(n => (
            <div key={n.id} onClick={() => open(n)} style={{
              display: 'flex', gap: 10, padding: '10px 10px', borderRadius: 10, cursor: 'pointer',
              background: n.read ? 'transparent' : 'rgba(124,108,252,0.08)',
            }}>
              <div style={{ fontSize: 18, flexShrink: 0 }}>{ICONS[n.type] || '📢'}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: n.read ? 500 : 700 }}>{n.title}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2, lineHeight: 1.5 }}>{n.body}</div>
                <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 4 }}>{timeAgo(n.created_at)}</div>
              </div>
              {!n.read && <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent2)', marginTop: 6, flexShrink: 0 }} />}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
