export default function Hero({ onRegister, onAuth, onPoints, totalItems }) {
  return (
    <div style={{ position: 'relative', padding: '36px 40px 28px', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse 60% 50% at 20% 50%, rgba(124,108,252,0.12) 0%, transparent 70%), radial-gradient(ellipse 40% 40% at 80% 30%, rgba(252,108,154,0.08) 0%, transparent 60%)',
      }} />
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.25,
        backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }} />

      <div style={{ position: 'relative', maxWidth: 680 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          padding: '5px 14px', borderRadius: 99,
          background: 'rgba(124,108,252,0.15)', border: '1px solid rgba(124,108,252,0.3)',
          fontSize: 12, color: 'var(--accent)', marginBottom: 20, fontWeight: 500,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent3)', animation: 'blink 1.5s infinite', display: 'inline-block' }} />
          실시간 업데이트 중 · 현재 {totalItems}건 등록됨
        </div>

        <h1 style={{ fontSize: 'clamp(30px, 5vw, 50px)', fontWeight: 900, lineHeight: 1.1, letterSpacing: -2, marginBottom: 16 }}>
          분실물, 이제<br />
          <em style={{
            fontStyle: 'normal',
            background: 'linear-gradient(135deg, var(--accent), var(--accent2) 60%, var(--accent3))',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            빠르게 찾으세요
          </em>
        </h1>

        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.7, maxWidth: 500, marginBottom: 26, fontWeight: 300 }}>
          습득자가 등록하면 실시간으로 반영됩니다. 물건을 돌려주면{' '}
          <strong style={{ color: 'var(--gold)' }}>포인트</strong>와{' '}
          <strong style={{ color: 'var(--warm)' }}>신뢰 온도</strong>가 올라가요.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={onRegister} style={{
            padding: '11px 24px', borderRadius: 10, border: 'none',
            background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            📦 습득물 등록하기
          </button>
          
          <button onClick={() => {
            if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  const { latitude: lat, longitude: lng } = pos.coords;
                  fetch('http://localhost:4000/api/auth/location', {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(localStorage.getItem('token')
                        ? { Authorization: `Bearer ${localStorage.getItem('token')}` }
                        : {}),
                    },
                    body: JSON.stringify({ lat, lng }),
                  }).then(() => {
                    alert('📍 위치 인증 완료! 주변 분실물을 우선 표시합니다.');
                  });
                },
                (err) => {
                  if (err.code === 1) {
                    alert('위치 접근 권한을 허용해주세요.');
                  } else {
                    alert('위치를 가져올 수 없습니다. 다시 시도해주세요.');
                  }
                },
                { timeout: 10000, maximumAge: 60000 }
              );
            } else {
              alert('이 브라우저는 위치 서비스를 지원하지 않습니다.');
            }
          }} style={{
            padding: '11px 24px', borderRadius: 10,
            border: '1px solid var(--border)', background: 'transparent',
            color: 'var(--text)', fontSize: 14, fontWeight: 500,
            cursor: 'pointer', fontFamily: 'Noto Sans KR, sans-serif',
          }}>
            📍 위치 인증 후 검색
        </button>

        </div>

        <div onClick={onPoints} style={{
          display: 'inline-flex', alignItems: 'center', gap: 10,
          padding: '10px 16px', borderRadius: 10, marginTop: 16,
          background: 'linear-gradient(135deg, rgba(245,200,66,0.12), rgba(245,200,66,0.04))',
          border: '1px solid rgba(245,200,66,0.25)',
          fontSize: 12, color: 'var(--gold)', cursor: 'pointer',
        }}>
          🪙 <strong>물건을 돌려주면 최대 500P 적립!</strong> &nbsp;·&nbsp; 포인트로 프리미엄 기능 이용하기 →
        </div>
      </div>
    </div>
  )
}