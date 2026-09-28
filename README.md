# 잃어버리지마 (look_for)

습득물 등록 · 분실 신고 자동 매칭 · 1:1 실시간 채팅으로 분실물을 주인에게 돌려주는 플랫폼

## 기술 스택

| 구분 | 사용 기술 |
|---|---|
| 프론트엔드 | React 19, Vite, Socket.io-client |
| 백엔드 | Node.js, Express, Socket.io, JWT, express-validator |
| DB / 스토리지 | PostgreSQL (Supabase), Supabase Storage |
| 인증 | 휴대폰 SMS 인증 (Twilio Verify, 미설정 시 개발모드) |
| 문서 / 테스트 | Swagger UI (OpenAPI 3), Jest + Supertest |
| 배포 / 개발환경 | Vercel(프론트), Railway(백엔드), Docker Compose(로컬) |

## 시스템 구조

```mermaid
flowchart LR
  U[사용자 브라우저<br/>React + Vite] -- REST /api --> S[Express API 서버]
  U <-- Socket.io<br/>실시간 채팅·알림 --> S
  S -- SQL --> DB[(PostgreSQL<br/>Supabase)]
  S -- 이미지 업로드 --> ST[Supabase Storage]
  S -- SMS 인증 --> TW[Twilio Verify]
  S -. 등록 시 실행 .-> M[매칭 알고리즘<br/>services/matching.js]
```

## 폴더 구조

```
look_for/
├── client/                 # 프론트엔드 (Vercel)
│   └── src/
│       ├── components/     # 화면 컴포넌트 (모달, 채팅, 마이페이지 등)
│       └── lib/            # api.js (API 호출), socket.js (실시간 연결)
├── server/                 # 백엔드 (Railway)
│   ├── src/
│   │   ├── app.js          # Express 앱 (라우터·에러 처리·Swagger)
│   │   ├── index.js        # 서버 실행 + Socket.io
│   │   ├── routes/         # API 라우트
│   │   ├── services/       # 매칭 알고리즘, 포인트, 알림
│   │   ├── middleware/     # JWT 인증, 입력 검증
│   │   ├── socket/         # 실시간 채팅
│   │   ├── docs/           # OpenAPI 명세
│   │   └── db/             # schema.sql, migrate, seed
│   └── tests/              # 단위 · 통합 테스트
└── docker-compose.yml      # 로컬 DB + 서버
```

## 실행 방법

### A. Docker로 로컬 실행 (Supabase 없이)

```bash
docker compose up --build          # DB 생성 → 스키마 → 샘플 데이터 → 서버 실행
cd client && npm install && npm run dev
```

- 프론트: http://localhost:5173
- API 문서: http://localhost:4000/api-docs
- 샘플 계정: `01011110001`(김민준) · `01011110002`(이서연) · `01011110003`(박지호) — 개발모드라 인증번호가 자동 입력됩니다.

### B. Supabase DB로 실행

```bash
cd server
cp .env.example .env               # DATABASE_URL, SUPABASE_URL 등 입력
npm install
npm run migrate                    # 스키마 생성/업데이트 (여러 번 실행해도 안전)
npm run dev

cd ../client
cp .env.example .env               # VITE_API_URL=http://localhost:4000
npm install && npm run dev
```

> ⚠️ 2학기 업데이트 배포 전 **반드시 운영 DB에 `npm run migrate`를 한 번 실행**하세요.
> 새 컬럼(points, trust_temp)과 테이블(lost_reports, matches, point_history)이 없으면 로그인 후 API가 오류를 냅니다.

### 서버 스크립트

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 (nodemon) |
| `npm run migrate` | `schema.sql` 적용 |
| `npm run seed` | 샘플 데이터 (샘플 계정 데이터만 초기화 후 재생성) |
| `npm test` | 단위 + 통합 테스트 (`.env.test`의 **테스트 전용 DB** 필요) |
| `npm run test:unit` | 매칭 알고리즘 단위 테스트 (DB 불필요) |

## 핵심 로직: 분실물 자동 매칭

`server/src/services/matching.js`

분실 신고와 습득물을 5개 항목으로 비교해 0~100점을 계산합니다.

| 항목 | 배점 | 방식 |
|---|---|---|
| 카테고리 | 30 | 같아야 비교 대상 (다르면 0점) |
| 해시태그 | 20 | Jaccard 유사도 |
| 키워드 | 20 | 제목·설명 토큰 겹침 비율 |
| 날짜 | 15 | 분실일 이후 습득, 14일 이내일수록 높음 |
| 위치 | 15 | 좌표 거리(하버사인, 5km 이내) / 좌표 없으면 장소명 비교 |

- **매칭 조건**: 총점 50점 이상 **그리고** 해시태그+키워드 8점 이상 (같은 카테고리·같은 날짜만으로 매칭되는 것 방지)
- **실행 시점**: 분실 신고 등록 시 → 게시 중인 습득물 전체와 비교 / 습득물 등록·수정 시 → 열린 분실 신고 전체와 비교
- 새 매칭이 생기면 분실자에게 실시간 알림

## 포인트 · 신뢰온도 정책 (서버 기준)

| 이벤트 | 포인트 | 온도 |
|---|---|---|
| 습득물 등록 | +100P | +0.1° |
| 반환 완료 (분실자가 수령 확인) | +200P (습득자) | +0.5° |
| 신고 3회 누적 → 게시물 숨김 | - | -0.5° |

온도 범위 30.0° ~ 42.0°, 시작 36.5°. 모든 변동은 `point_history`에 기록됩니다.
