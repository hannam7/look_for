import { useState, useEffect, useCallback } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Sidebar from './components/Sidebar'
import ItemGrid from './components/ItemGrid'
import ChatPanel from './components/ChatPanel'
import AuthModal from './components/AuthModal'
import RegisterModal from './components/RegisterModal'
import DetailModal from './components/DetailModal'
import PointModal from './components/PointModal'
import TrustModal from './components/TrustModal'
import Toast from './components/Toast'
import NicknameModal from './components/NicknameModal'
import MyPage from './components/MyPage'
import LostReportModal from './components/LostReportModal'
import NotificationPanel from './components/NotificationPanel'
import {
  getUser, getToken, setUser as saveUser, removeToken, removeUser,
  fetchMe, fetchStats, fetchUnreadChats, fetchNotifications, setUnauthorizedHandler,
} from './lib/api'
import { connectSocket, disconnectSocket } from './lib/socket'

export default function App() {
  const [user, setUser] = useState(getUser())
  const [token, setToken] = useState(getToken())
  const [modal, setModal] = useState(null) // auth | register | detail | points | trust | nickname | mypage | lost
  const [selectedItem, setSelectedItem] = useState(null)
  const [editItem, setEditItem] = useState(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatItem, setChatItem] = useState(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [items, setItems] = useState([])
  const [filters, setFilters] = useState({ q: '', category: '', hashtag: '', sort: 'latest' })
  const [reloadKey, setReloadKey] = useState(0)
  const [stats, setStats] = useState(null)
  const [unreadChats, setUnreadChats] = useState(0)
  const [unreadNotis, setUnreadNotis] = useState(0)

  const showToast = useCallback((msg, type = '') => {
    setToast({ msg, type, id: Date.now() })
    setTimeout(() => setToast(null), 3200)
  }, [])

  const reloadItems = () => { setReloadKey(k => k + 1); loadStats() }

  const loadStats = () => fetchStats().then(setStats).catch(() => {})

  // 서버 기준 내 정보(포인트 · 신뢰온도) 갱신
  const refreshMe = useCallback(async () => {
    if (!getToken()) return
    try {
      const me = await fetchMe()
      setUser(me)
      saveUser(me)
    } catch { /* 401 은 unauthorized 핸들러에서 처리 */ }
  }, [])

  const refreshUnread = useCallback(() => {
    if (!getToken()) return
    fetchUnreadChats().then(d => setUnreadChats(d.count)).catch(() => {})
    fetchNotifications().then(d => setUnreadNotis(d.unread)).catch(() => {})
  }, [])

  const handleLogout = useCallback((silent) => {
    removeToken()
    removeUser()
    disconnectSocket()
    setUser(null)
    setToken(null)
    setChatOpen(false)
    setNotifOpen(false)
    setUnreadChats(0)
    setUnreadNotis(0)
    showToast(silent === true ? '로그인이 만료되었습니다. 다시 로그인해주세요.' : '로그아웃 되었습니다.', silent === true ? 'warn' : '')
  }, [showToast])

  useEffect(() => {
    setUnauthorizedHandler(() => handleLogout(true))
    loadStats()
  }, [handleLogout])

  // 로그인 상태가 되면: 내 정보 갱신 + 소켓 연결
  useEffect(() => {
    if (!token) return
    refreshMe()
    refreshUnread()
    const socket = connectSocket(token)
    socket.on('notification', (n) => {
      setUnreadNotis(c => c + 1)
      showToast(n.title, n.type === 'report' ? 'warn' : 'gold')
      if (n.type === 'resolved' || n.type === 'report') refreshMe()
    })
    socket.on('chat_update', refreshUnread)
    return () => disconnectSocket()
  }, [token, refreshMe, refreshUnread, showToast])

  const openChat = (item) => {
    if (!user) { setModal('auth'); return }
    setChatItem(item)
    setChatOpen(true)
    setNotifOpen(false)
  }

  const openDetail = (item) => {
    setSelectedItem(item)
    setModal('detail')
  }

  const openRegister = (item = null) => {
    if (!user) { setModal('auth'); return }
    setEditItem(item)
    setModal('register')
  }

  const handleLogin = (u, t) => {
    setUser(u)
    setToken(t)
    setModal(u.nickname ? null : 'nickname')
    if (u.nickname) showToast('🔐 로그인 완료!')
  }

  const temp = Number(user?.trust_temp ?? 36.5)
  const points = user?.points ?? 0

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar
        user={user}
        userPoints={points}
        userTemp={temp}
        unreadNotis={unreadNotis}
        onHome={() => { setModal(null); setFilters({ q: '', category: '', hashtag: '', sort: 'latest' }); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
        onAuth={() => setModal('auth')}
        onRegister={() => openRegister()}
        onLost={() => user ? setModal('lost') : setModal('auth')}
        onChat={() => user ? setChatOpen(true) : setModal('auth')}
        onNotifications={() => user ? setNotifOpen(o => !o) : setModal('auth')}
        onPoints={() => user ? setModal('points') : setModal('auth')}
        onTrust={() => user ? setModal('trust') : setModal('auth')}
        onLogout={handleLogout}
        onMyPage={() => user ? setModal('mypage') : setModal('auth')}
      />

      {notifOpen && user && (
        <NotificationPanel
          onClose={() => setNotifOpen(false)}
          onRead={(count) => setUnreadNotis(count)}
          onOpenChat={() => { setNotifOpen(false); setChatOpen(true) }}
          onOpenLost={() => { setNotifOpen(false); setModal('mypage-lost') }}
        />
      )}

      <Hero
        user={user}
        onRegister={() => openRegister()}
        onLost={() => user ? setModal('lost') : setModal('auth')}
        onPoints={() => user ? setModal('points') : setModal('auth')}
        totalItems={stats?.active_items ?? items.length}
        nearMode={filters.sort === 'near'}
        onLocated={(on) => setFilters(f => ({ ...f, sort: on ? 'near' : 'latest' }))}
        onUserUpdate={refreshMe}
        showToast={showToast}
      />

      <div style={{
        display: 'flex',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
        background: 'var(--surface)',
      }}>
        {[
          [stats ? stats.total_items.toLocaleString() : '-', '총 등록 건수', ''],
          [stats ? stats.active_items.toLocaleString() : '-', '현재 게시 중', ''],
          [user ? points.toLocaleString() : '-', '내 포인트', 'var(--gold)'],
          [stats ? `${stats.resolve_rate}%` : '-', '평균 해결율', ''],
        ].map(([n, l, color], i) => (
          <div key={l} style={{
            flex: 1,
            padding: '16px 20px',
            textAlign: 'center',
            borderRight: i < 3 ? '1px solid var(--border)' : 'none',
          }}>
            <div style={{
              fontFamily: 'Space Mono, monospace',
              fontSize: 20,
              fontWeight: 700,
              color: color || 'var(--accent)',
            }}>{n}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>{l}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', minHeight: 'calc(100vh - 280px)' }}>
        <Sidebar filters={filters} setFilters={setFilters} reloadKey={reloadKey} />
        <ItemGrid
          filters={filters}
          setFilters={setFilters}
          reloadKey={reloadKey}
          user={user}
          items={items}
          setItems={setItems}
          onDetail={openDetail}
          onChat={openChat}
          onRegister={() => openRegister()}
          onNeedAuth={() => setModal('auth')}
          showToast={showToast}
        />
      </div>

      {/* 채팅 패널 */}
      <ChatPanel
        open={chatOpen}
        onClose={() => { setChatOpen(false); setChatItem(null); refreshUnread() }}
        user={user}
        initialItem={chatItem}
        showToast={showToast}
        onResolved={() => { reloadItems(); refreshUnread() }}
        onRead={refreshUnread}
      />

      {/* FAB */}
      {!chatOpen && (
        <button className="chat-fab" onClick={() => user ? setChatOpen(true) : setModal('auth')}>
          💬
          {unreadChats > 0 && <span className="fab-badge">{unreadChats > 99 ? '99+' : unreadChats}</span>}
        </button>
      )}

      {/* 모달들 */}
      {modal === 'auth' && (
        <AuthModal onClose={() => setModal(null)} onLogin={handleLogin} showToast={showToast} />
      )}
      {modal === 'register' && (
        <RegisterModal
          onClose={() => { setModal(null); setEditItem(null) }}
          user={user}
          editItem={editItem}
          showToast={showToast}
          onSuccess={(item, isEdit) => {
            reloadItems()
            if (!isEdit) refreshMe()
            if (isEdit && selectedItem?.id === item.id) setSelectedItem(s => ({ ...s, ...item }))
          }}
          onNeedAuth={() => setModal('auth')}
        />
      )}
      {modal === 'lost' && (
        <LostReportModal
          onClose={() => setModal(null)}
          showToast={showToast}
          onDetail={openDetail}
          onOpenMyPage={() => setModal('mypage-lost')}
        />
      )}
      {modal === 'detail' && selectedItem && (
        <DetailModal
          item={selectedItem}
          onClose={() => setModal(null)}
          onChat={() => { setModal(null); openChat(selectedItem) }}
          onEdit={(item) => openRegister(item)}
          onDeleted={() => { setModal(null); reloadItems() }}
          onNeedAuth={() => setModal('auth')}
          onChanged={(patch) => setItems(prev => prev.map(i => i.id === selectedItem.id ? { ...i, ...patch } : i))}
          user={user}
          showToast={showToast}
        />
      )}
      {modal === 'points' && (
        <PointModal
          onClose={() => setModal(null)}
          userPoints={points}
          hasBadge={!!user?.has_badge}
          onUpdated={() => { refreshMe(); reloadItems() }}
          showToast={showToast}
        />
      )}
      {modal === 'trust' && (
        <TrustModal onClose={() => setModal(null)} userTemp={temp} />
      )}
      {modal === 'nickname' && (
        <NicknameModal
          onSave={(updatedUser) => {
            setUser(updatedUser)
            setModal(null)
            showToast('✅ 닉네임이 설정되었습니다!')
          }}
        />
      )}
      {(modal === 'mypage' || modal === 'mypage-lost') && (
        <MyPage
          user={user}
          initialTab={modal === 'mypage-lost' ? 'lost' : 'mine'}
          onClose={() => setModal(null)}
          showToast={showToast}
          onDetail={openDetail}
          onEdit={(item) => openRegister(item)}
          onChanged={reloadItems}
          onLost={() => setModal('lost')}
        />
      )}

      {toast && <Toast key={toast.id} msg={toast.msg} type={toast.type} />}
    </div>
  )
}
