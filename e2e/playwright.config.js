// 시스템 테스트(E2E) 설정
//   BASE_URL  : 프론트 주소 (기본 http://localhost:5173)
//   API_URL   : 백엔드 주소 (기본 http://localhost:4000)
//   사전 조건 : 서버가 개발모드(SMS 인증번호 자동 입력)로 실행 중이고 npm run seed 완료
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'results.json' }], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
    locale: 'ko-KR',
    screenshot: 'only-on-failure',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
});
