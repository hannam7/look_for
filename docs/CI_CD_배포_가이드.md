# 잃어버리지마 — CI/CD 구성 및 배포 가이드

- 작성일: 2026-11-03 (최종 갱신: 2026-12-10)
- 대상: 7단계 시스템 배포 · 운영 (CI/CD)
- 구성: GitHub Actions(CI) + Vercel · Railway 자동 배포(CD) + 매일 운영 상태 점검

## 1. 전체 흐름

1. 개발자가 main 브랜치에 push
2. [CI] GitHub Actions가 서버 테스트 → 프론트 빌드 → 시나리오 테스트(E2E) 실행
3. [CD] Vercel이 프론트엔드를 자동 빌드 · 배포 → look-for.vercel.app
4. [CD] Railway가 CI 통과를 기다린 뒤 백엔드 배포 → lookfor-production.up.railway.app
5. [운영] 매일 09:00 상태 점검 — 서버 · DB · 사이트를 확인하고 실패하면 메일 알림

| 구분 | 도구 | 파일 · 위치 | 실행 시점 |
|---|---|---|---|
| CI | GitHub Actions | .github/workflows/ci.yml | main에 push, Pull Request, 수동 실행 |
| CD (프론트) | Vercel | Vercel 프로젝트 설정 | main에 push |
| CD (백엔드) | Railway | Railway 서비스 설정 | main에 push (CI 통과 대기) |
| 운영 점검 | GitHub Actions | .github/workflows/health.yml | 매일 09:00 (KST), 수동 실행 |
| DB | Supabase (PostgreSQL) | server/src/db/schema.sql · migrate.js | 스키마 변경 시 수동 실행 |

## 2. CI — 자동 검사 (ci.yml)

push할 때마다 3개 작업이 실행되고, 하나라도 실패하면 GitHub에 빨간 X가 표시된다.

| 작업 | 하는 일 | 실패 조건 |
|---|---|---|
| ① 서버 테스트 | 테스트용 PostgreSQL 16 컨테이너 생성 → 패키지 설치 → 보안 점검 → DB 마이그레이션 → 단위 · 통합 테스트 140개 + 커버리지 | 보안 취약점(high 이상), 테스트 1개라도 실패 |
| ② 프론트 빌드 | 패키지 설치 → 보안 점검 → 코드 규칙 검사(ESLint) → 운영 빌드 | 보안 취약점, 린트 오류, 빌드 실패 |
| ③ 시나리오 테스트 | ①②가 통과하면 실행. 새 DB + 샘플 데이터 → 서버 · 화면 실행 → Playwright로 사용자 시나리오 13개(15개 흐름) 실행 | 시나리오 1개라도 실패 |

설계 시 고려한 점

- 운영 DB를 쓰지 않음: CI는 매번 비어 있는 테스트 DB를 새로 만든다. 운영 데이터가 오염되거나 테스트끼리 간섭하지 않음 (버그 H-2, H-4 재발 방지)
- 보안 점검 자동화: `npm audit --omit=dev --audit-level=high` — 실제 운영에 들어가는 패키지만 검사 (버그 A-5 재발 방지)
- 실패 원인 확인: 커버리지 리포트, E2E 리포트 · 스크린샷 · 서버 로그를 결과물(Artifacts)로 저장
- 같은 브랜치에 연속 push 시 이전 실행은 자동 취소 (concurrency)

## 3. 로컬 검증 결과 (CI와 같은 단계로 실행)

| 단계 | 결과 |
|---|---|
| 서버 보안 점검 | 취약점 0건 (점검 중 critical 1건 포함 신규 취약점 발견 → 업데이트로 해결) |
| DB 마이그레이션 | 성공 |
| 단위 · 통합 테스트 | 140 / 140 통과 |
| 커버리지 | 라인 94.3% |
| 프론트 보안 점검 | 취약점 0건 |
| ESLint | 오류 0 (React Compiler 최적화 권고 2개 규칙은 경고로 조정) |
| 운영 빌드 | 성공 |
| 시나리오 테스트 (E2E) | 13 / 13 통과 (39초) |
| 워크플로 문법 검사 (actionlint) | 오류 0 |
| 합계 테스트 | 153 / 153 통과 |

실제 GitHub Actions에서도 11월 16일 첫 실행부터 통과했으며, 이후 push마다 같은 검사가 자동 실행된다. CI 실행 중 발견된 채팅 시나리오 타이밍 문제(느린 환경에서 목록 표시 지연)는 테스트 코드를 보완해 해결했다.

## 4. CD — 자동 배포

### 4-1. 프론트엔드 (Vercel)

- main에 push → Vercel이 자동으로 `client` 폴더 빌드 후 배포 (약 1분)
- 환경변수: `VITE_API_URL = https://lookfor-production.up.railway.app`
- 주의: Vercel 무료(Hobby) 플랜은 커밋 작성자가 저장소 소유자(hannam7)여야 배포된다 (버그 F-4)

```
git config user.name "hannam7"
git config user.email "<GitHub 계정 이메일>"
```

### 4-2. 백엔드 (Railway)

- main에 push → Railway가 `server` 폴더를 자동 배포
- 권장 설정 (Railway 대시보드 → 서비스 → Settings)
  - Wait for CI: 켜기 — GitHub Actions가 통과해야 배포 시작
  - Healthcheck Path: `/health` — 새 버전이 정상 응답해야 트래픽 전환, 실패하면 이전 버전 유지
- 환경변수: `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `NODE_ENV=production`

### 4-3. 데이터베이스 (Supabase)

- 스키마 변경 시 실행: `cd server && npm run migrate` (운영 DATABASE_URL 사용, schema.sql 적용)
- schema.sql은 `IF NOT EXISTS`로 작성되어 이미 있는 테이블 · 인덱스는 건너뜀 → 여러 번 실행해도 안전

## 5. 운영 상태 점검 (health.yml)

매일 오전 9시(KST)에 자동 실행, 실패하면 GitHub가 저장소 소유자에게 메일을 보낸다.

| 점검 항목 | 확인 방법 | 잡아내는 문제 |
|---|---|---|
| 백엔드 서버 | `GET /health` 응답 | Railway 중단 · 만료 (버그 F-3) |
| DB 연결 | `GET /api/stats` 응답 (실제 DB 조회) | Supabase 일시정지 (버그 F-2) |
| 프론트 사이트 | 메인 페이지에 "잃어버리지마" 포함 여부 | Vercel 배포 실패 · 사이트 중단 |

## 6. 비밀값 관리

| 항목 | 저장 위치 | 저장소 커밋 |
|---|---|---|
| 운영 DB 주소 · JWT 비밀키 · Supabase 키 | Railway / Vercel 환경변수 | 하지 않음 |
| 로컬 개발용 .env, .env.test | 각자 PC | 하지 않음 (.gitignore) |
| CI용 DB · JWT 값 | ci.yml에 테스트 전용 값 (컨테이너 안에서만 사용) | 커밋 (운영과 무관한 값) |
| GitHub 인증 | Git Credential Manager | 하지 않음 (버그 A-6) |

## 7. 문제 발생 시 대응

| 상황 | 대응 |
|---|---|
| CI 빨간 X | Actions 탭 → 실패한 작업 로그 확인 → 결과물(e2e-report, server-coverage) 다운로드 → 로컬에서 같은 테스트 재현 후 수정 |
| 보안 점검 실패 | `npm audit fix` → 테스트 재실행 → push |
| 배포 후 사이트 이상 | Vercel · Railway 대시보드 → Deployments → 이전 정상 버전 "Redeploy / Rollback" |
| 상태 점검 실패 메일 | Railway · Supabase 대시보드에서 서비스 상태 확인 → 일시정지면 Restore, 만료면 플랜 확인 |
| 사이트가 옛 버전 | Vercel 배포 기록에서 "Blocked" 여부 확인 → git 작성자 정보 확인 |

## 8. 로컬에서 CI와 같은 검사 실행

```
# 서버
cd server
npm ci
npm audit --omit=dev --audit-level=high
npm run test:coverage

# 프론트
cd client
npm ci
npm run lint
npm run build

# 시나리오 테스트 (서버 4000 · 화면 5173 실행 중일 때)
cd e2e
npx playwright test
```
