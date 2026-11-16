const { expect } = require('@playwright/test');

const API = process.env.API_URL || 'http://localhost:4000';
// 실행할 때마다 겹치지 않는 테스트용 번호 (0109xxxxxxx)
const newPhone = () => '0109' + String(Date.now()).slice(-7);
// 실행마다 다른 접미사 → 이전 실행 데이터와 겹치지 않음
const RUN = Date.now().toString(36).slice(-4);
const today = () => new Date().toLocaleDateString('sv-SE');
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE');

// 새 브라우저 사용자 (확인창은 자동 수락)
async function newUser(browser, opts = {}) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  return { ctx, page };
}

// 휴대폰 인증 로그인 (개발모드: 인증번호 자동 입력) → 닉네임 없으면 설정
async function login(page, phone, nickname) {
  await page.goto('/');
  await page.getByRole('button', { name: '본인 인증' }).click();
  await page.getByPlaceholder('01012345678').fill(phone);
  await page.getByRole('button', { name: '인증번호 발송' }).click();
  await expect(page.getByPlaceholder('000000')).toHaveValue(/^\d{6}$/);
  await page.getByRole('button', { name: '확인', exact: true }).click();
  // 신규 가입이면 닉네임 설정 창, 기존 회원이면 로그인 완료 안내가 뜸
  const nick = page.getByPlaceholder('닉네임 입력 (1~20자)');
  const done = page.getByText('🔐 로그인 완료!');
  await expect(nick.or(done)).toBeVisible();
  if (await nick.isVisible()) {
    await nick.fill(nickname || '테스터');
    await page.getByRole('button', { name: /닉네임 저장하기/ }).click();
    await expect(nick).toHaveCount(0);
  }
  await expect(page.getByRole('button', { name: '로그아웃' })).toBeVisible();
}

// 화면에 떠 있는 모달(최상단) 안에서 찾기
const modal = (page) => page.locator('div[style*="z-index: 200"]').last();

// API로 바로 준비 데이터 만들기 (화면 조작이 목적이 아닌 사전 조건용)
async function apiLogin(request, phone) {
  const s = await (await request.post(`${API}/api/auth/send-code`, { data: { phone } })).json();
  const r = await (await request.post(`${API}/api/auth/verify-code`, { data: { phone, code: s.code } })).json();
  return r.token;
}
async function apiPost(request, token, path, data) {
  const res = await request.post(`${API}${path}`, { data, headers: { Authorization: `Bearer ${token}` } });
  return res.json();
}

module.exports = { RUN, API, newPhone, today, daysAgo, newUser, login, modal, apiLogin, apiPost };
