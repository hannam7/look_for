import { useState, useEffect, useRef } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'

export default function ChatPanel({ open, onClose, user, initialItem, showToast, addPoints, addTemp }) {
  const [rooms, setRooms] = useState([])
  const [activeRoom, setActiveRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef()
  const pollRef = useRef()
  const activeRoomRef = useRef(null)

  const getToken = () => localStorage.getItem('token')

  const loadRooms = async () => {
    if (!user) return
    try {
      const res = await fetch(`${API}/api/chat/rooms`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      })
      const data = await res.json()
      if (Array.isArray(data)) setRooms(data)
    } catch {}
  }

  const loadMessages = async (room) => {
    if (!room) return
    try {
      const res = await fetch(`${API}/api/chat/rooms/${room.id}/messages`, {
        headers: { Authorization: `Bearer ${getToken()}` }
      })
      const data = await res.json()
      if (Array.isArray(data)) {
        setMessages(data)
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      }
    } catch {}
  }

  const openRoom = async (room) => {
    setActiveRoom(room)
    activeRoomRef.current = room
    setMessages([])
    await loadMessages(room)

    clearInterval(pollRef.current)
    pollRef.current = setInterval(() => {
      if (activeRoomRef.current) loadMessages(activeRoomRef.current)
    }, 3000)
  }

  useEffect(() => {
    if (open && initialItem && user) {
      (async () => {
        try {
          setLoading(true)
          const res = await fetch(`${API}/api/chat/rooms`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${getToken()}`,
            },
            body: JSON.stringify({ item_id: initialItem.id }),
          })
          const data = await res.json()
          await loadRooms()
          const rooms2Res = await fetch(`${API}/api/chat/rooms`, {
            headers: { Authorization: `Bearer ${getToken()}` }
          })
          const rooms2 = await rooms2Res.json()
          if (Array.isArray(rooms2)) {
            setRooms(rooms2)
            const room = rooms2.find(r => r.id === data.room_id)
            if (room) await openRoom(room)
          }
        } catch (e) {
          showToast('채팅방 생성 실패', 'warn')
        } finally {
          setLoading(false)
        }
      })()
    }
  }, [initialItem, open])

  useEffect(() => {
    if (open && user) loadRooms()
    return () => clearInterval(pollRef.current)
  }, [open, user])

  useEffect(() => {
    if (!open) {
      clearInterval(pollRef.current)
      activeRoomRef.current = null
    }
  }, [open])

  const sendMessage = async () => {
    if (!input.trim() || !activeRoom) return

    const spamWords = ['http', 'www', '010-', '광고', '홍보']
    if (spamWords.some(w => input.includes(w))) {
      showToast('개인 연락처나 외부 링크는 공유할 수 없습니다.', 'warn')
      return
    }
    if (input.length > 200) {
      showToast('200자 이내로 입력해주세요.', 'warn')
      return
    }

    const content = input.trim()
    setInput('')

    // 낙관적 업데이트 (먼저 화면에 표시)
    const tempMsg = {
      id: 'temp-' + Date.now(),
      room_id: activeRoom.id,
      sender_id: user.id,
      content,
      type: 'text',
      created_at: new Date().toISOString(),
      sender_nickname: user.nickname,
    }
    setMessages(prev => [...prev, tempMsg])
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)

    try {
      const res = await fetch(`${API}/api/chat/rooms/${activeRoom.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ content }),
      })
      if (!res.ok) throw new Error('전송 실패')

      // 서버에서 실제 메시지 목록 다시 로드
      await loadMessages(activeRoom)
    } catch (e) {
      showToast('메시지 전송 실패', 'warn')
      setInput(content)
      // 임시 메시지 제거
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id))
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  const handleResolve = async () => {
    if (!confirm('케이스를 해결 완료로 처리할까요?')) return
    try {
      const res = await fetch(`${API}/api/chat/rooms/${activeRoom.id}/resolve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` }
      })
      if (!res.ok) throw new Error('처리 실패')
      addPoints(200, '분실물 반환 완료')
      addTemp(0.5)
      showToast('🎉 케이스 해결! +200P, +0.5° 적립!', 'gold')
      setActiveRoom(null)
      activeRoomRef.current = null
      clearInterval(pollRef.current)
      loadRooms()
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  if (!open) return null

  return (
    <div style={{
      position: 'fixed', right: 0, top: 64, bottom: 0, width: 390,
      background: 'var(--surface)', borderLeft: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', zIndex: 160,
    }}>
      {activeRoom ? (
        <>
          {/* 메시지 헤더 */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button onClick={() => {
              setActiveRoom(null)
              activeRoomRef.current = null
              clearInterval(pollRef.current)
            }} style={{ width: 26, height: 26, borderRadius: 7, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 12 }}>←</button>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--surface2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>👤</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{activeRoom.partner_nickname || '상대방'}</div>
              <div style={{ fontSize: 10, color: 'var(--accent3)' }}>● 온라인</div>
            </div>
            <button onClick={handleResolve} style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(108,252,208,0.3)', background: 'transparent', color: 'var(--accent3)', fontSize: 11, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>✅ 해결완료</button>
          </div>

          {/* 물건 정보 */}
          <div style={{ margin: '8px 10px 0', padding: '9px 11px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
            <span style={{ fontSize: 20 }}>📦</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 12 }}>{activeRoom.item_title}</div>
            </div>
            <span style={{ padding: '2px 8px', borderRadius: 99, background: 'rgba(108,252,208,0.12)', color: 'var(--accent3)', fontSize: 10, fontWeight: 700, border: '1px solid rgba(108,252,208,0.25)' }}>보관 중</span>
          </div>

          {/* 메시지 목록 */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {messages.map(msg => {
              const isMe = msg.sender_id === user?.id
              if (msg.type === 'system') {
                return (
                  <div key={msg.id} style={{ textAlign: 'center', padding: '5px 12px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 99, fontSize: 11, color: 'var(--muted)', alignSelf: 'center' }}>
                    {msg.content}
                  </div>
                )
              }
              return (
                <div key={msg.id} style={{ display: 'flex', gap: 7, alignItems: 'flex-end', flexDirection: isMe ? 'row-reverse' : 'row' }}>
                  {!isMe && (
                    <div style={{ width: 24, height: 24, borderRadius: 7, background: 'var(--surface2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, flexShrink: 0 }}>👤</div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: '72%', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                    <div style={{
                      padding: '8px 12px', borderRadius: 14, fontSize: 13, lineHeight: 1.55, wordBreak: 'break-word',
                      background: isMe ? 'var(--accent)' : 'var(--surface2)',
                      color: isMe ? '#fff' : 'var(--text)',
                      border: isMe ? 'none' : '1px solid var(--border)',
                      borderBottomRightRadius: isMe ? 4 : 14,
                      borderBottomLeftRadius: isMe ? 14 : 4,
                      opacity: msg.id?.startsWith('temp-') ? 0.7 : 1,
                    }}>
                      {msg.content}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--muted)', padding: '0 2px' }}>
                      {new Date(msg.created_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* 입력창 */}
          <div style={{ padding: '8px 10px 14px', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: 7, alignItems: 'flex-end' }}>
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="메시지를 입력하세요..."
                rows={1}
                style={{ flex: 1, padding: '8px 13px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 18, color: 'var(--text)', fontSize: 13, fontFamily: 'Noto Sans KR, sans-serif', outline: 'none', resize: 'none', minHeight: 34, maxHeight: 100, lineHeight: 1.5 }}
              />
              <button onClick={sendMessage} style={{ width: 34, height: 34, borderRadius: '50%', border: 'none', background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>➤</button>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* 채팅방 목록 */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>💬 채팅</div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 1 }}>진행 중인 대화 {rooms.length}건</div>
            </div>
            <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 13 }}>✕</button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 6 }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}>불러오는 중...</div>
            ) : rooms.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}>
                <div style={{ fontSize: 32, marginBottom: 10 }}>💬</div>
                <div style={{ fontSize: 13 }}>아직 채팅이 없어요</div>
                <div style={{ fontSize: 12, marginTop: 6 }}>게시물의 채팅 버튼을 눌러 시작하세요</div>
              </div>
            ) : rooms.map(room => (
              <div key={room.id} onClick={() => openRoom(room)} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 10px', borderRadius: 10, cursor: 'pointer',
                border: '1px solid transparent', marginBottom: 2, transition: 'background 0.15s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div style={{ width: 38, height: 38, borderRadius: 11, background: 'var(--surface2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>📦</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{room.partner_nickname || '상대방'}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 1 }}>{room.last_message || room.item_title}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <span style={{ fontSize: 10, color: 'var(--muted)' }}>
                    {room.last_message_at ? new Date(room.last_message_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                  {parseInt(room.unread_count) > 0 && (
                    <span style={{ minWidth: 18, height: 18, borderRadius: 9, padding: '0 5px', background: 'var(--accent2)', color: '#fff', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{room.unread_count}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}