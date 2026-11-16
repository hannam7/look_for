export default function Navbar({
  user, userPoints, userTemp, unreadNotis = 0,
  onHome, onAuth, onRegister, onLost, onChat, onNotifications, onPoints, onTrust, onLogout, onMyPage
}) {
  const tempColor = userTemp >= 39.5 ? '#ff6b35' : userTemp >= 37.5 ? '#f5c842' : '#6cbcfc'
  const tempEmoji = userTemp >= 39.5 ? '🔥' : userTemp >= 37.5 ? '🌡' : '❄️'

  return (
    <nav style={{
      position: 'sticky', top: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 40px', height: 64,
      background: 'rgba(10,10,15,0.9)', backdropFilter: 'blur(20px)',
      borderBottom: '1px solid var(--border)',
    }}>
      <div style={{
        fontFamily: 'Space Mono, monospace', fontSize: 20, fontWeight: 700,
        letterSpacing: -1,
        background: 'linear-gradient(135deg, var(--accent), var(--accent2))',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      }}>
        잃어<span style={{ WebkitTextFillColor: 'var(--accent3)' }}>버리지마</span>
      </div>

      <div style={{ display: 'flex', gap: 4, background: 'var(--surface)', padding: 4, borderRadius: 10, border: '1px solid var(--border)' }}>
        {[
          ['🔍 찾기', onHome],
          ['📦 등록', onRegister],
          ['🙋 분실 신고', onLost],
          ['👤 마이페이지', onMyPage],
        ].map(([label, handler], i) => (
          <button key={label}
            onClick={handler}
            style={{
              padding: '7px 16px', borderRadius: 7, border: 'none',
              background: i === 0 ? 'var(--accent)' : 'transparent',
              color: i === 0 ? '#fff' : 'var(--muted)',
              fontFamily: 'Noto Sans KR, sans-serif', fontSize: 13, fontWeight: 500, cursor: 'pointer',
            }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {user && (
          <>
        {/* 포인트 */}
        <div onClick={onPoints} style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '6px 14px', borderRadius: 20,
          background: 'rgba(245,200,66,0.1)', border: '1px solid rgba(245,200,66,0.3)',
          cursor: 'pointer',
        }}>
          <span>🪙</span>
          <span style={{ fontFamily: 'Space Mono, monospace', fontSize: 13, fontWeight: 700, color: 'var(--gold)' }}>
            {userPoints.toLocaleString()}
          </span>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>P</span>
        </div>

        {/* 신뢰 온도 */}
        <div onClick={onTrust} style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '6px 14px', borderRadius: 20,
          background: 'rgba(255,107,53,0.1)', border: '1px solid rgba(255,107,53,0.3)',
          cursor: 'pointer',
        }}>
          <span>{tempEmoji}</span>
          <span style={{ fontFamily: 'Space Mono, monospace', fontSize: 13, fontWeight: 700, color: tempColor }}>
            {userTemp.toFixed(1)}°
          </span>
        </div>
          </>
        )}

        {/* 알림 */}
        <button onClick={onNotifications} title="알림" style={{
          position: 'relative', width: 36, height: 34, borderRadius: 8,
          border: '1px solid var(--border)', background: 'transparent',
          color: 'var(--muted)', fontSize: 15, cursor: 'pointer',
        }}>
          🔔
          {unreadNotis > 0 && (
            <span style={{
              position: 'absolute', top: -5, right: -5, minWidth: 17, height: 17, padding: '0 4px',
              borderRadius: 9, background: 'var(--accent2)', color: '#fff', fontSize: 10, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>{unreadNotis > 99 ? '99+' : unreadNotis}</span>
          )}
        </button>

        {/* 채팅 */}
        <button onClick={onChat} style={{
          padding: '7px 16px', borderRadius: 8,
          border: '1px solid var(--border)', background: 'transparent',
          color: 'var(--muted)', fontSize: 13, cursor: 'pointer',
          fontFamily: 'Noto Sans KR, sans-serif',
        }}>
          💬 채팅
        </button>

        {user ? (
          <>
            <button onClick={onRegister} style={{
              padding: '7px 18px', borderRadius: 8, border: 'none',
              background: 'var(--accent)', color: '#fff', fontSize: 13,
              fontWeight: 600, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              + 등록하기
            </button>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              {user.nickname || user.phone?.slice(-4)}{user.has_badge && <span title="신뢰 인증"> ✅</span>}
            </span>
            <button onClick={() => onLogout()} style={{
              padding: '6px 12px', borderRadius: 8,
              border: '1px solid var(--border)', background: 'transparent',
              color: 'var(--muted)', fontSize: 12, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              로그아웃
            </button>
          </>
        ) : (
          <>
            <button onClick={onAuth} style={{
              padding: '7px 16px', borderRadius: 8,
              border: '1px solid var(--border)', background: 'transparent',
              color: 'var(--muted)', fontSize: 13, cursor: 'pointer',
              fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              본인 인증
            </button>
            <button onClick={onRegister} style={{
              padding: '7px 18px', borderRadius: 8, border: 'none',
              background: 'var(--accent)', color: '#fff', fontSize: 13,
              fontWeight: 600, cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            }}>
              + 등록하기
            </button>
          </>
        )}
      </div>
    </nav>
  )
}