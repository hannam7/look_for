import { useState, useEffect } from 'react'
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
import { getUser, getToken } from './lib/api'
import NicknameModal from './components/NicknameModal'
import MyPage from './components/MyPage'

export default function App() {
  const [user, setUser] = useState(getUser())
  const [token, setToken] = useState(getToken())
  const [modal, setModal] = useState(null) // 'auth' | 'register' | 'detail' | 'points' | 'trust'
  const [selectedItem, setSelectedItem] = useState(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatItem, setChatItem] = useState(null)
  const [toast, setToast] = useState(null)
  const [items, setItems] = useState([])
  const [filters, setFilters] = useState({ q: '', category: '', hashtag: '' })
  const [userPoints, setUserPoints] = useState(1250)
  const [userTemp, setUserTemp] = useState(38.5)

  const showToast = (msg, type = '') => {
    setToast({ msg, type, id: Date.now() })
    setTimeout(() => setToast(null), 3200)
  }

  const openChat = (item) => {
    if (!user) { setModal('auth'); return }
    setChatItem(item)
    setChatOpen(true)
  }

  const openDetail = (item) => {
    setSelectedItem(item)
    setModal('detail')
  }

  const handleLogin = (u, t) => {
    setUser(u)
    setToken(t)
    setModal(null)
    // 닉네임 없으면 닉네임 설정 모달
    if (!u.nickname) {
      setModal('nickname')
    } else {
      showToast('🔐 로그인 완료!')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setToken(null)
    showToast('로그아웃 되었습니다.')
  }

  const addPoints = (amount, reason) => {
    setUserPoints(p => p + amount)
    showToast(`🪙 ${reason}: +${amount}P 적립!`, 'gold')
  }

  const addTemp = (amount) => {
    setUserTemp(t => Math.min(42, parseFloat((t + amount).toFixed(1))))
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar
        user={user}
        userPoints={userPoints}
        userTemp={userTemp}
        onAuth={() => setModal('auth')}
        onRegister={() => setModal('register')}
        onChat={() => user ? setChatOpen(true) : setModal('auth')}
        onPoints={() => setModal('points')}
        onTrust={() => setModal('trust')}
        onLogout={handleLogout}
        onMyPage={() => user ? setModal('mypage') : setModal('auth')}
      />

      <Hero
        onRegister={() => setModal('register')}
        onAuth={() => setModal('auth')}
        onPoints={() => setModal('points')}
        totalItems={items.length}
      />

      <div style={{
  display: 'flex',
  borderTop: '1px solid var(--border)',
  borderBottom: '1px solid var(--border)',
  background: 'var(--surface)',
}}>
  {[
    ['2,847', '총 등록 건수', ''],
    [items.length.toString(), '현재 게시 중', ''],
    [userPoints.toLocaleString(), '내 포인트', 'var(--gold)'],
    ['42.3%', '평균 해결율', ''],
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

      <div style={{
        display: 'flex',
        minHeight: 'calc(100vh - 280px)',
      }}>
        <Sidebar filters={filters} setFilters={setFilters} />
        <ItemGrid
          filters={filters}
          user={user}
          items={items}
          setItems={setItems}
          onDetail={openDetail}
          onChat={openChat}
          onRegister={() => setModal('register')}
          showToast={showToast}
        />
      </div>

      {/* 채팅 패널 */}
      <ChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        user={user}
        initialItem={chatItem}
        showToast={showToast}
        addPoints={addPoints}
        addTemp={addTemp}
        userTemp={userTemp}
      />

      {/* FAB */}
      {!chatOpen && (
        <button className="chat-fab" onClick={() => user ? setChatOpen(true) : setModal('auth')}>
          💬
          <span className="fab-badge">0</span>
        </button>
      )}

      {/* 모달들 */}
      {modal === 'auth' && (
        <AuthModal onClose={() => setModal(null)} onLogin={handleLogin} showToast={showToast} />
      )}
      {modal === 'register' && (
        <RegisterModal
          onClose={() => setModal(null)}
          user={user}
          showToast={showToast}
          addPoints={addPoints}
          addTemp={addTemp}
          onSuccess={(item) => setItems(prev => [item, ...prev])}
          onNeedAuth={() => setModal('auth')}
        />
      )}
      {modal === 'detail' && selectedItem && (
        <DetailModal
          item={selectedItem}
          onClose={() => setModal(null)}
          onChat={() => { setModal(null); openChat(selectedItem) }}
          user={user}
        />
      )}
      {modal === 'points' && (
        <PointModal
          onClose={() => setModal(null)}
          userPoints={userPoints}
          setUserPoints={setUserPoints}
          showToast={showToast}
        />
      )}
      {modal === 'trust' && (
        <TrustModal
          onClose={() => setModal(null)}
          userTemp={userTemp}
        />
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
      {modal === 'mypage' && (
        <MyPage
          user={user}
          onClose={() => setModal(null)}
          showToast={showToast}
          onDetail={openDetail}
        />
      )}

      {toast && <Toast key={toast.id} msg={toast.msg} type={toast.type} />}
    </div>
  )
}