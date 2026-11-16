import { useState, useEffect, useRef } from 'react'
import { fetchRooms, createRoom, fetchMessages, sendMessage as apiSend, resolveRoom } from '../lib/api'
import { getSocket } from '../lib/socket'

// 스팸 사전 차단 (서버 utils/spamFilter.js 와 동일한 규칙)
const SPAM_PATTERNS = [
  /https?:\/\/|www\.|[a-z0-9-]+\.(com|net|kr|co\.kr|io|me|ly)(\/|\b)/i,
  /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/,
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
  /(카톡|카카오톡|kakao|라인|텔레그램|telegram|인스타|insta)\s*(아이디|id|ID|:)/i,
  /오픈\s*채팅|open\.kakao/i,
  /(광고|홍보)\s*(문의|합니다|해요|드립니다|환영)/,
]

export default function ChatPanel({ open, onClose, user, initialItem, showToast, onResolved, onRead }) {
  const [rooms, setRooms] = useState([])
  const [activeRoom, setActiveRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [partnerTyping, setPartnerTyping] = useState(false)
  const messagesEndRef = useRef()
  const activeRoomRef = useRef(null)
  const typingTimer = useRef()
  const lastTypingSent = useRef(0)

  const scrollBottom = () => setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)

  const loadRooms = async () => {
    if (!user) return []
    try {
      const data = await fetchRooms()
      setRooms(data)
      return data
    } catch { return [] }
  }

  const loadMessages = async (room) => {
    try {
      const data = await fetchMessages(room.id)
      setMessages(data)
      scrollBottom()
      onRead?.()
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const leaveRoom = () => {
    const socket = getSocket()
    if (socket && activeRoomRef.current) socket.emit('leave_room', activeRoomRef.current.id)
    activeRoomRef.current = null
    setActiveRoom(null)
    setPartnerTyping(false)
  }

  const openRoom = async (room) => {
    leaveRoom()
    setActiveRoom(room)
    activeRoomRef.current = room
    setMessages([])
    await loadMessages(room)
    // 입장 처리(권한 확인)가 끝난 뒤 한 번 더 불러와 그 사이 도착한 메시지 누락 방지
    getSocket()?.emit('join_room', room.id, () => {
      if (activeRoomRef.current?.id === room.id) loadMessages(room)
    })
  }

  // 실시간 이벤트 구독
  useEffect(() => {
    const socket = getSocket()
    if (!socket || !open) return

    const onMessage = (msg) => {
      if (activeRoomRef.current?.id !== msg.room_id) return
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev
        // 내가 보낸 임시 메시지를 실제 메시지로 교체
        const withoutTemp = msg.sender_id === user?.id
          ? prev.filter(m => !(String(m.id).startsWith('temp-') && m.content === msg.content))
          : prev
        return [...withoutTemp, msg]
      })
      setPartnerTyping(false)
      scrollBottom()
      // 보고 있는 방의 메시지는 바로 읽음 처리
      if (msg.sender_id !== user?.id) fetchMessages(msg.room_id).then(() => onRead?.()).catch(() => {})
    }
    // 상대가 보낸 메시지 등 채팅방 변화 → 목록 갱신, 보고 있는 방이면 메시지도 다시 불러옴
    const onChatUpdate = (d) => {
      loadRooms()
      if (d?.room_id && activeRoomRef.current?.id === d.room_id) loadMessages(activeRoomRef.current)
    }
    const onTyping = ({ room_id }) => {
      if (activeRoomRef.current?.id !== room_id) return
      setPartnerTyping(true)
      clearTimeout(typingTimer.current)
      typingTimer.current = setTimeout(() => setPartnerTyping(false), 2500)
    }
    const onResolvedEvt = ({ room_id }) => {
      if (activeRoomRef.current?.id === room_id) {
        setActiveRoom(r => r && { ...r, status: 'resolved', item_status: 'resolved' })
        loadMessages({ id: room_id })
      }
      loadRooms()
    }
    const onReconnect = () => {
      if (activeRoomRef.current) {
        socket.emit('join_room', activeRoomRef.current.id)
        loadMessages(activeRoomRef.current)
      }
    }

    socket.on('new_message', onMessage)
    socket.on('chat_update', onChatUpdate)
    socket.on('typing', onTyping)
    socket.on('room_resolved', onResolvedEvt)
    socket.on('connect', onReconnect)
    return () => {
      socket.off('new_message', onMessage)
      socket.off('chat_update', onChatUpdate)
      socket.off('typing', onTyping)
      socket.off('room_resolved', onResolvedEvt)
      socket.off('connect', onReconnect)
    }
  }, [open, user?.id])

  // 게시물에서 '채팅' 클릭 시 방 생성/입장
  useEffect(() => {
    if (!(open && initialItem && user)) return
    (async () => {
      try {
        setLoading(true)
        const data = await createRoom(initialItem.id)
        const list = await loadRooms()
        const room = list.find(r => r.id === data.room_id)
        if (room) await openRoom(room)
      } catch (e) {
        showToast(e.message || '채팅방 생성 실패', 'warn')
      } finally {
        setLoading(false)
      }
    })()
  }, [initialItem, open])

  useEffect(() => {
    if (open && user) loadRooms()
    if (!open) leaveRoom()
  }, [open, user])

  const handleInput = (e) => {
    setInput(e.target.value)
    const now = Date.now()
    if (activeRoom && now - lastTypingSent.current > 1500) {
      getSocket()?.emit('typing', activeRoom.id)
      lastTypingSent.current = now
    }
  }

  const sendMessage = async () => {
    const content = input.trim()
    if (!content || !activeRoom) return
    if (SPAM_PATTERNS.some(re => re.test(content))) {
      showToast('개인 연락처나 외부 링크는 공유할 수 없습니다.', 'warn')
      return
    }
    if (content.length > 200) {
      showToast('200자 이내로 입력해주세요.', 'warn')
      return
    }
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
    scrollBottom()

    try {
      const saved = await apiSend(activeRoom.id, content)
      // 소켓 이벤트가 먼저 왔을 수도 있으므로 중복 없이 교체
      setMessages(prev => {
        const rest = prev.filter(m => m.id !== tempMsg.id)
        return rest.some(m => m.id === saved.id) ? rest : [...rest, saved]
      })
    } catch (e) {
      showToast(e.message || '메시지 전송 실패', 'warn')
      setInput(content)
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id))
    }
  }

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return // 한글 조합 중 Enter 무시
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  const handleResolve = async () => {
    if (!confirm('물건을 돌려받으셨나요? 수령 확인 시 습득자에게 200P가 지급됩니다.')) return
    try {
      await resolveRoom(activeRoom.id)
      showToast('🎉 케이스 해결! 습득자에게 감사 포인트가 지급되었어요.', 'gold')
      setActiveRoom(r => ({ ...r, status: 'resolved', item_status: 'resolved' }))
      loadMessages(activeRoom)
      loadRooms()
      onResolved?.()
    } catch (e) {
      showToast(e.message, 'warn')
    }
  }

  const roomOpen = activeRoom?.status === 'open'
  const isLoser = activeRoom?.my_role === 'loser'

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
            <button onClick={leaveRoom} style={{ width: 26, height: 26, borderRadius: 7, border: '1px solid var(--border)', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 12 }}>←</button>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--surface2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>👤</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{activeRoom.partner_nickname || '상대방'}</div>
              <div style={{ fontSize: 10, color: partnerTyping ? 'var(--accent)' : 'var(--muted)' }}>
                {partnerTyping ? '입력 중...' : isLoser ? '습득자' : '분실자'}
              </div>
            </div>
            {roomOpen && isLoser && (
              <button onClick={handleResolve} style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid rgba(108,252,208,0.3)', background: 'transparent', color: 'var(--accent3)', fontSize: 11, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif' }}>✅ 수령 확인</button>
            )}
            {roomOpen && !isLoser && (
              <span style={{ fontSize: 10, color: 'var(--muted)' }}>분실자가 수령 확인 시 완료</span>
            )}
            {!roomOpen && (
              <span style={{ padding: '3px 9px', borderRadius: 8, background: 'rgba(124,108,252,0.15)', color: 'var(--accent)', fontSize: 11, fontWeight: 700 }}>
                {activeRoom.status === 'resolved' ? '해결 완료' : '종료됨'}
              </span>
            )}
          </div>

          {/* 물건 정보 */}
          <div style={{ margin: '8px 10px 0', padding: '9px 11px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
            <span style={{ fontSize: 20 }}>📦</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 12 }}>{activeRoom.item_title}</div>
            </div>
            <span style={{ padding: '2px 8px', borderRadius: 99, background: 'rgba(108,252,208,0.12)', color: 'var(--accent3)', fontSize: 10, fontWeight: 700, border: '1px solid rgba(108,252,208,0.25)' }}>
              {activeRoom.item_status === 'resolved' ? '반환 완료' : '보관 중'}
            </span>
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
                      opacity: String(msg.id).startsWith('temp-') ? 0.7 : 1,
                    }}>
                      {msg.content}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--muted)', padding: '0 2px' }}>
                      {isMe && msg.read_at && <span style={{ color: 'var(--accent)', marginRight: 4 }}>읽음</span>}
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
            {roomOpen ? (
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-end' }}>
                <textarea
                  value={input}
                  onChange={handleInput}
                  onKeyDown={handleKeyDown}
                  placeholder="메시지를 입력하세요... (연락처·링크 공유 불가)"
                  rows={1}
                  maxLength={200}
                  style={{ flex: 1, padding: '8px 13px', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 18, color: 'var(--text)', fontSize: 13, fontFamily: 'Noto Sans KR, sans-serif', outline: 'none', resize: 'none', minHeight: 34, maxHeight: 100, lineHeight: 1.5 }}
                />
                <button onClick={sendMessage} style={{ width: 34, height: 34, borderRadius: '50%', border: 'none', background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>➤</button>
              </div>
            ) : (
              <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--muted)', padding: 8 }}>종료된 채팅방입니다.</div>
            )}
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