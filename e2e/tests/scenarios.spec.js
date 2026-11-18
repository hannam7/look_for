// 시스템 통합 시나리오 테스트: 브라우저(프론트) ↔ API 서버 ↔ DB ↔ Socket.io
const { test, expect } = require('@playwright/test');
const path = require('path');
const { RUN, newPhone, today, daysAgo, newUser, login, modal, apiLogin, apiPost } = require('./helpers');

const IMG = path.join(__dirname, 'fixtures', 'wallet.png');

test.describe.serial('잃어버리지마 전체 흐름', () => {

  test('S01 비로그인 사용자가 메인에서 통계 · 습득물 · 인기 해시태그를 본다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('총 등록 건수')).toBeVisible();
    await expect(page.locator('main').getByText(/총 \d+건/)).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: '상세' }).first()).toBeVisible();
    await expect(page.getByText('#지갑').first()).toBeVisible();
    await expect(page.getByText('평균 해결율')).toBeVisible();
  });

  test('S02 신규 사용자가 휴대폰 인증으로 가입하고 닉네임을 설정한다', async ({ browser }) => {
    const { page } = await newUser(browser);
    await login(page, newPhone(), '시나리오테스터');
    await expect(page.locator('nav').getByText('시나리오테스터')).toBeVisible();
  });

  test('S03 검색 · 카테고리 · 해시태그로 습득물을 찾는다', async ({ page }) => {
    await page.goto('/');
    const grid = page.locator('main');
    await page.getByPlaceholder('물건 이름, 특징...').fill('에어팟');
    await expect(grid.getByText('에어팟 프로 케이스 (화이트)')).toBeVisible();
    await expect(grid.getByText('갈색 가죽 반지갑 (남성용)')).toHaveCount(0);
    await page.getByPlaceholder('물건 이름, 특징...').fill('');
    await page.locator('aside div', { hasText: /^🔑\s*열쇠$/ }).click();
    await expect(grid.getByText('자동차 스마트키 (현대)')).toBeVisible();
    await expect(grid.getByText('총 1건')).toBeVisible();
    await page.locator('aside').getByText('전체 보기').click();
    await page.locator('aside').getByText('#지갑').click();
    await expect(grid.getByText('갈색 가죽 반지갑 (남성용)')).toBeVisible();
  });

  test('S04 위치 인증 후 가까운 습득물부터 본다', async ({ browser }) => {
    const { page } = await newUser(browser, {
      geolocation: { latitude: 37.4979, longitude: 127.0276 }, permissions: ['geolocation'],
    });
    await page.goto('/');
    await page.getByRole('button', { name: '📍 위치 인증 후 검색' }).click();
    await expect(page.getByRole('button', { name: /내 주변순 정렬 중/ })).toBeVisible();
    // 강남역 기준 가장 가까운 물건이 첫 카드, 거리 표시
    await expect(page.locator('main').getByText('검은색 크로스백 (여성용)').first()).toBeVisible();
    await expect(page.locator('main').getByText(/· 0(\.\d)?km/).first()).toBeVisible();
  });

  test('S05 습득자가 사진과 함께 습득물을 등록하고 100P를 받는다', async ({ browser }) => {
    const { page } = await newUser(browser);
    await login(page, newPhone(), '등록테스터');
    await page.locator('nav').getByRole('button', { name: '📦 등록' }).click();
    const m = modal(page);
    await m.locator('input[type=file]').setInputFiles(IMG);
    await m.getByPlaceholder('예: 검은색 지갑, 에어팟 케이스').fill(`시나리오 남색 카드지갑 ${RUN}`);
    await m.locator('select').selectOption('지갑·카드');
    await m.getByPlaceholder('예: 강남역 2번 출구').fill('시나리오역 3번 출구');
    await m.getByPlaceholder('태그 입력 후 Enter...').fill('카드지갑');
    await m.getByPlaceholder('태그 입력 후 Enter...').press('Enter');
    await m.getByRole('button', { name: /실시간 등록하기/ }).click();
    await expect(page.getByText(/등록 완료! \+100P/)).toBeVisible();
    const card = page.locator('main').getByText(`시나리오 남색 카드지갑 ${RUN}`);
    await expect(card).toBeVisible();
    await expect(page.locator(`main img[alt="시나리오 남색 카드지갑 ${RUN}"]`)).toBeVisible();
    await expect(page.locator('nav').getByText('100', { exact: true })).toBeVisible();
  });

  test('S06 작성자가 게시물을 수정하고 삭제한다', async ({ browser, request }) => {
    const phone = newPhone();
    const token = await apiLogin(request, phone);
    await apiPost(request, token, '/api/items', { title: `수정 전 제목 ${RUN}`, category: '기타', found_date: today(), location_name: '수정역' });
    const { page } = await newUser(browser);
    await login(page, phone, '수정테스터');
    await page.locator('main').getByText(`수정 전 제목 ${RUN}`).click();
    await modal(page).getByRole('button', { name: '✏️ 수정' }).click();
    const m = modal(page);
    await m.getByPlaceholder('예: 검은색 지갑, 에어팟 케이스').fill(`수정 후 제목 ${RUN}`);
    await m.getByRole('button', { name: /수정 내용 저장/ }).click();
    await expect(page.locator('main').getByText(`수정 후 제목 ${RUN}`)).toBeVisible();
    await page.locator('main').getByText(`수정 후 제목 ${RUN}`).click();
    await modal(page).getByRole('button', { name: '🗑 삭제' }).click();
    await expect(page.locator('main').getByText(`수정 후 제목 ${RUN}`)).toHaveCount(0);
  });

  test('S07 분실자가 분실 신고를 하면 비슷한 습득물이 바로 매칭된다', async ({ browser }) => {
    const { page } = await newUser(browser);
    await login(page, newPhone(), '분실테스터');
    await page.locator('nav').getByRole('button', { name: '🙋 분실 신고' }).click();
    const m = modal(page);
    await m.getByPlaceholder('예: 갈색 가죽 반지갑').fill('갈색 반지갑을 잃어버렸어요');
    await m.locator('input[type=date]').fill(daysAgo(3)); // 습득(2일 전)보다 먼저 분실
    await m.locator('select').selectOption('지갑·카드');
    await m.getByPlaceholder('예: 교대역 근처').fill('교대역');
    await m.getByPlaceholder(/예: 지갑, 갈색/).fill('지갑');
    await m.getByPlaceholder(/예: 지갑, 갈색/).press('Enter');
    await m.getByRole('button', { name: /신고하고 매칭 결과 보기/ }).click();
    await expect(m.getByText('갈색 가죽 반지갑 (남성용)')).toBeVisible();
    await expect(m.getByText(/\d+%/).first()).toBeVisible();
    // 색상이 다른 물건(검은색 크로스백 등)은 매칭되지 않음
    await expect(m.getByText(/검은/)).toHaveCount(0);
  });

  test('S08 습득물이 새로 등록되면 기존 분실 신고자에게 실시간 알림이 간다', async ({ browser, request }) => {
    const loserPhone = newPhone();
    const { page } = await newUser(browser);
    await login(page, loserPhone, '알림대기');
    const token = await apiLogin(request, loserPhone);
    await apiPost(request, token, '/api/lost-reports', {
      title: `주황색 우산 잃어버림 ${RUN}`, category: '기타', lost_date: today(), location_name: '알림역', hashtags: ['#우산', '#주황색'],
    });
    const finderToken = await apiLogin(request, newPhone());
    await apiPost(request, finderToken, '/api/items', {
      title: `주황색 장우산 ${RUN}`, category: '기타', found_date: today(), location_name: '알림역 2번 출구', hashtags: ['#우산', '#주황색'],
    });
    // 새로고침 없이 토스트 + 알림 배지
    await expect(page.getByText('새 습득물이 매칭되었어요')).toBeVisible();
    await page.getByRole('button', { name: /🔔/ }).click();
    await expect(page.getByText(new RegExp(`주황색 장우산 ${RUN}`)).first()).toBeVisible();
  });

  test('S09~S11 채팅 요청 → 실시간 대화 → 연락처 차단 → 수령 확인 · 보상', async ({ browser, request }) => {
    const finderPhone = newPhone();
    const finderToken = await apiLogin(request, finderPhone);
    await apiPost(request, finderToken, '/api/items', {
      title: `시나리오 회색 백팩 ${RUN}`, category: '가방·파우치', found_date: today(), location_name: '채팅역',
    });
    const finder = await newUser(browser);
    await login(finder.page, finderPhone, '습득자');
    const loser = await newUser(browser);
    await login(loser.page, newPhone(), '분실자');

    // S09 채팅 요청 → 습득자 알림 → 실시간 메시지
    await loser.page.locator('main').getByText(`시나리오 회색 백팩 ${RUN}`).click();
    await modal(loser.page).getByRole('button', { name: '💬 채팅으로 연락' }).click();
    const loserInput = loser.page.getByPlaceholder(/메시지를 입력하세요/);
    await expect(loserInput).toBeVisible();
    // 습득자: 알림 벨 → '새 채팅 요청' 클릭 → 채팅 목록 → 대화방
    await expect(finder.page.locator('nav').getByRole('button', { name: /🔔\s*\d+/ })).toBeVisible();
    await finder.page.locator('nav').getByRole('button', { name: /🔔/ }).click();
    await finder.page.getByText('새 채팅 요청').first().click();
    // CI처럼 느린 환경에서 채팅 목록이 늦게 뜨면 채팅 버튼으로 다시 열기
    const room = finder.page.getByText('분실자', { exact: true }).first();
    if (!(await room.waitFor({ timeout: 5000 }).then(() => true).catch(() => false))) {
      // 같은 문구의 토스트를 눌렀을 수 있음 → 알림 패널을 닫고 채팅 버튼으로 열기
      await finder.page.mouse.click(5, 450);
      await finder.page.locator('nav').getByRole('button', { name: /💬/ }).click();
    }
    await room.click();
    await loserInput.fill('안녕하세요, 제 가방 같아요!');
    await loserInput.press('Enter');
    await expect(finder.page.getByText('안녕하세요, 제 가방 같아요!')).toBeVisible({ timeout: 3000 });
    await finder.page.getByPlaceholder(/메시지를 입력하세요/).fill('채팅역 역무실에 맡겨뒀어요');
    await finder.page.getByPlaceholder(/메시지를 입력하세요/).press('Enter');
    await expect(loser.page.getByText('채팅역 역무실에 맡겨뒀어요')).toBeVisible({ timeout: 3000 });

    // S10 연락처 공유 차단
    await loserInput.fill('010-1234-5678 로 전화주세요');
    await loserInput.press('Enter');
    await expect(loser.page.getByText('개인 연락처나 외부 링크는 공유할 수 없습니다.')).toBeVisible();
    await expect(finder.page.getByText('010-1234-5678 로 전화주세요')).toHaveCount(0);

    // S11 수령 확인 → 반환 완료, 습득자 +200P / +0.5° (등록 +100P / +0.1° 포함 → 300P / 37.1°)
    await expect(finder.page.getByRole('button', { name: '✅ 수령 확인' })).toHaveCount(0);
    await loser.page.getByRole('button', { name: '✅ 수령 확인' }).click();
    await expect(finder.page.getByText('반환 완료!').first()).toBeVisible();
    await expect(finder.page.locator('nav').getByText('300', { exact: true })).toBeVisible();
    await expect(finder.page.locator('nav').getByText('37.1°')).toBeVisible();
    await expect(loser.page.getByText('종료된 채팅방입니다.')).toBeVisible();
  });

  test('S12 게시물을 저장하고 마이페이지에서 확인한다', async ({ browser }) => {
    const { page } = await newUser(browser);
    await login(page, newPhone(), '북마크테스터');
    await page.getByPlaceholder('물건 이름, 특징...').fill('스마트키');
    const card = page.locator('main > div > div').filter({ hasText: '자동차 스마트키 (현대)' }).first();
    await card.getByTitle('저장').click();
    await expect(page.getByText('게시물을 저장했어요')).toBeVisible();
    await page.locator('nav').getByRole('button', { name: '👤 마이페이지' }).click();
    await modal(page).getByRole('button', { name: /저장한 게시물/ }).click();
    await expect(modal(page).getByText('자동차 스마트키 (현대)')).toBeVisible();
  });

  test('S13 서로 다른 3명이 신고하면 게시물이 숨겨진다', async ({ browser, request }) => {
    const owner = await apiLogin(request, newPhone());
    const item = await apiPost(request, owner, '/api/items', { title: `신고 대상 게시물 ${RUN}`, category: '기타', found_date: today(), location_name: '신고역' });
    for (const r of [await apiLogin(request, newPhone()), await apiLogin(request, newPhone())])
      await apiPost(request, r, '/api/reports', { item_id: item.id, reason: '허위 게시물' });
    const { page } = await newUser(browser);
    await login(page, newPhone(), '세번째신고자');
    await page.locator('main').getByText(`신고 대상 게시물 ${RUN}`).click();
    await modal(page).getByRole('button', { name: '🚨 신고' }).click();
    await modal(page).getByText('스팸·광고', { exact: true }).click();
    await modal(page).getByRole('button', { name: '신고 접수' }).click();
    await expect(page.getByText('게시물이 숨김 처리되었습니다')).toBeVisible();
    await page.reload();
    await expect(page.locator('main').getByText(`신고 대상 게시물 ${RUN}`)).toHaveCount(0);
  });

  test('S14 모은 포인트로 게시물 상단 노출 · 신뢰 인증 뱃지를 사용한다', async ({ browser, request }) => {
    const phone = newPhone();
    const token = await apiLogin(request, phone);
    for (const n of [1, 2, 3])
      await apiPost(request, token, '/api/items', { title: `포인트용 물건 ${n} ${RUN}`, category: '기타', found_date: today(), location_name: '포인트역' });
    // 다른 사람이 더 나중에 올린 게시물 (상단 노출이 없으면 이게 맨 위)
    await apiPost(request, await apiLogin(request, newPhone()), '/api/items', { title: `나중 게시물 ${RUN}`, category: '기타', found_date: today(), location_name: '다른역' });
    const { page } = await newUser(browser);
    await login(page, phone, '포인트테스터');
    await expect(page.locator('nav').getByText('300', { exact: true })).toBeVisible();
    await page.locator('nav').getByText('P', { exact: true }).click();
    const m = modal(page);
    // 준비 중 기능은 차감 없음
    await m.getByText('커피 쿠폰 교환', { exact: true }).click();
    await expect(page.getByText(/준비 중인 기능/)).toBeVisible();
    // 상단 노출: 내 게시물 선택 → 300P 차감 → 목록 맨 위 + 📌 표시
    await m.getByText('게시물 상단 노출', { exact: true }).click();
    await m.getByRole('button', { name: new RegExp(`포인트용 물건 1 ${RUN}`) }).click();
    await expect(page.getByText('게시물 상단 노출 사용 완료!')).toBeVisible();
    await expect(m.getByText('사용: 게시물 상단 노출')).toBeVisible();
    await expect(page.locator('nav').getByText('0', { exact: true })).toBeVisible();
    // 잔액이 부족하면 뱃지 구매 불가
    await m.getByText('신뢰 인증 뱃지', { exact: true }).click();
    await expect(page.getByText(/포인트 부족/)).toBeVisible();
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 5);
    const first = page.locator('main').getByText(/포인트용 물건 1|나중 게시물/).first();
    await expect(first).toHaveText(new RegExp(`포인트용 물건 1 ${RUN}`));
    await expect(page.locator('main').getByText('📌 추천').first()).toBeVisible();
  });

  test('S15 로그인 토큰이 만료되면 자동으로 로그아웃된다', async ({ browser }) => {
    const { page } = await newUser(browser);
    await login(page, newPhone(), '만료테스터');
    await page.evaluate(() => localStorage.setItem('token', 'expired.token.value'));
    await page.reload();
    await expect(page.getByText('로그인이 만료되었습니다')).toBeVisible();
    await expect(page.getByRole('button', { name: '본인 인증' })).toBeVisible();
  });
});
