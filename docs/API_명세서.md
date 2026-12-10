# 잃어버리지마 — API 명세서 · 시스템 개략도

- 작성일: 2026-12-10 · API 버전 2.0.0 (OpenAPI 3.0.3)
- 기본 주소: https://lookfor-production.up.railway.app · 실시간 API 문서(Swagger UI): `/api-docs`
- 소스: `server/src/docs/openapi.js` (이 문서는 해당 명세에서 생성)

## 0. 시스템 개략도

<div class="diagram">
  <div class="box b1"><b>웹 클라이언트</b><br>React 19 + Vite<br><span>화면 9개 · Vercel</span></div>
  <div class="arrow">REST /api<br>⇄<br>Socket.io</div>
  <div class="box b2"><b>API 서버</b><br>Node.js + Express<br><span>REST API 35개 · 실시간 이벤트 8종 · Railway</span><br><span class="mods">인증(JWT) · 매칭 엔진 · 스팸 필터 · 포인트 · 알림</span></div>
  <div class="arrow">SQL<br>⇄<br>Storage</div>
  <div class="box b3"><b>Supabase</b><br>PostgreSQL 16<br><span>테이블 11개 · 사진 저장소</span></div>
</div>
<div class="diagram sub">
  <div class="box s">SMS 인증<br><span>Twilio Verify (미설정 시 개발 모드)</span></div>
  <div class="box s">CI/CD<br><span>GitHub Actions → Vercel · Railway 자동 배포</span></div>
  <div class="box s">운영 점검<br><span>매일 09:00 서버 · DB · 사이트 확인</span></div>
</div>

주요 흐름: 습득물 · 분실 신고 등록 → 서버 매칭 엔진이 점수 계산(50점 이상) → 분실자에게 실시간 알림 → 1:1 채팅(스팸 필터) → 분실자 수령 확인 → 습득자 포인트 · 신뢰온도 적립

## 공통 규칙

| 항목 | 내용 |
|---|---|
| 형식 | 요청 · 응답 모두 JSON (이미지 업로드만 multipart/form-data) |
| 인증 | 로그인 후 받은 JWT를 `Authorization: Bearer <토큰>` 헤더로 전달 (유효기간 7일) |
| 오류 응답 | `{ "error": "메시지" }` — 400 입력 오류 · 401 인증 필요/만료 · 403 권한 없음 · 404 없음 · 409 상태 충돌 · 429 요청 과다 |
| 요청 제한 | 인증번호 요청: 번호당 1분 5회, IP당 1분 60회 |
| 날짜 | `YYYY-MM-DD`, 오늘 이후 날짜는 거부 |

## 1. API 목록 (REST API 35개 + 헬스 체크)

| 분류 | 메서드 | 경로 | 설명 | 인증 |
|---|---|---|---|---|
| Auth | POST | `/api/auth/send-code` | 인증번호 발송 | - |
| Auth | POST | `/api/auth/verify-code` | 인증번호 확인 · 로그인 | - |
| Auth | GET | `/api/auth/me` | 내 정보 | 필요 |
| Auth | PUT | `/api/auth/nickname` | 닉네임 설정 | 필요 |
| Auth | PUT | `/api/auth/location` | 내 위치 저장 (거리순 정렬용) | 필요 |
| Items | GET | `/api/items` | 습득물 목록 · 검색 | - |
| Items | POST | `/api/items` | 습득물 등록 (+100P, 자동 매칭) | 필요 |
| Items | GET | `/api/items/hashtags` | 인기 해시태그 | - |
| Items | GET | `/api/items/user/mine` | 내 게시물 | 필요 |
| Items | GET | `/api/items/{id}` | 습득물 상세 | - |
| Items | PUT | `/api/items/{id}` | 습득물 수정 (작성자) | 필요 |
| Items | DELETE | `/api/items/{id}` | 습득물 삭제 (작성자) | 필요 |
| LostReports | POST | `/api/lost-reports` | 분실 신고 등록 → 즉시 매칭 | 필요 |
| LostReports | GET | `/api/lost-reports/mine` | 내 분실 신고 목록 | 필요 |
| LostReports | GET | `/api/lost-reports/{id}/matches` | 매칭 결과 조회 | 필요 |
| LostReports | PUT | `/api/lost-reports/{id}/close` | 분실 신고 종료 | 필요 |
| Chat | GET | `/api/chat/rooms` | 채팅방 목록 | 필요 |
| Chat | POST | `/api/chat/rooms` | 채팅방 생성 | 필요 |
| Chat | GET | `/api/chat/unread-count` | 안 읽은 메시지 수 | 필요 |
| Chat | GET | `/api/chat/rooms/{roomId}/messages` | 메시지 조회 (+읽음 처리) | 필요 |
| Chat | POST | `/api/chat/rooms/{roomId}/messages` | 메시지 전송 (스팸 필터, 실시간 전송) | 필요 |
| Chat | POST | `/api/chat/rooms/{roomId}/resolve` | 수령 확인 · 해결 완료 (분실자만, 습득자 +200P) | 필요 |
| Bookmarks | GET | `/api/bookmarks` | 저장한 게시물 | 필요 |
| Bookmarks | POST | `/api/bookmarks/{itemId}` | 게시물 저장 | 필요 |
| Bookmarks | DELETE | `/api/bookmarks/{itemId}` | 저장 취소 | 필요 |
| Reports | POST | `/api/reports` | 게시물 신고 (3회 누적 시 숨김) | 필요 |
| Reports | GET | `/api/reports/reasons` | 신고 사유 목록 | - |
| Notifications | GET | `/api/notifications` | 알림 목록 + 안 읽은 수 | 필요 |
| Notifications | PUT | `/api/notifications/read-all` | 모두 읽음 | 필요 |
| Notifications | PUT | `/api/notifications/{id}/read` | 읽음 처리 | 필요 |
| Points | GET | `/api/points` | 내 포인트 · 온도 · 내역 | 필요 |
| Points | GET | `/api/points/shop` | 포인트 사용처 목록 | - |
| Points | POST | `/api/points/use` | 포인트 사용 (상단 노출 300P: 7일간 목록 맨 위 · 신뢰 인증 뱃지 500P) | 필요 |
| Upload | POST | `/api/upload/images` | 이미지 업로드 (최대 5장, 5MB) | 필요 |
| Stats | GET | `/api/stats` | 메인 통계 (등록 수, 해결률 등) | - |
| Stats | GET | `/health` | 헬스 체크 | - |

## 2. API 상세

### 2-1. Auth — 휴대폰 인증 · 회원

#### POST /api/auth/send-code

- 설명: 인증번호 발송 — Twilio 미설정 시 개발모드로 응답에 code 가 포함됩니다. (1분 5회 제한)
- 인증: 불필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| phone | string | O | 01012345678 |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### POST /api/auth/verify-code

- 설명: 인증번호 확인 · 로그인
- 인증: 불필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| phone | string | O |  |
| code | string | O | 123456 |

- 응답: 200 로그인 성공 (object) · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/auth/me

- 설명: 내 정보
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 (User) · 400 오류 (Error) · 401 오류 (Error)

#### PUT /api/auth/nickname

- 설명: 닉네임 설정
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| nickname | string | - | 성원 |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### PUT /api/auth/location

- 설명: 내 위치 저장 (거리순 정렬용)
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| lat | number | - |  |
| lng | number | - |  |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-2. Items — 습득물 게시물

#### GET /api/items

- 설명: 습득물 목록 · 검색
- 인증: 불필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| q | query | string | - | 제목/설명/장소 검색 |
| category | query | string | - |  |
| hashtag | query | string | - |  |
| sort | query | string [latest, near] | - | near: 거리순 |
| lat | query | number | - |  |
| lng | query | number | - |  |
| page | query | integer | - |  |
| limit | query | integer | - |  |

- 응답: 200 성공 (object) · 400 오류 (Error) · 401 오류 (Error)

#### POST /api/items

- 설명: 습득물 등록 (+100P, 자동 매칭)
- 인증: Bearer 토큰(JWT) 필요

요청 본문 (ItemInput)

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| title | string | O | 검은색 반지갑 |
| description | string | - | 카드 3장 들어있음 |
| category | string [지갑·카드, 전자기기, 가방·파우치, 열쇠, 의류·액세서리, 기타] | O |  |
| found_date | string(date) | O | 2026-09-20 |
| location_name | string | O | 강남역 2번 출구 |
| lat | number | - | 37.4979 |
| lng | number | - | 127.0276 |
| storage_place | string | - | 역 분실물센터 |
| images | string[] | - |  |
| hashtags | string[] | - | #지갑,#검은색 |

- 응답: 201 등록됨 (Item) · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/items/hashtags

- 설명: 인기 해시태그
- 인증: 불필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/items/user/mine

- 설명: 내 게시물
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/items/{id}

- 설명: 습득물 상세
- 인증: 불필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

- 응답: 200 성공 (Item) · 400 오류 (Error) · 401 오류 (Error) · 404 오류 (Error)

#### PUT /api/items/{id}

- 설명: 습득물 수정 (작성자)
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

요청 본문 (ItemInput)

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| title | string | O | 검은색 반지갑 |
| description | string | - | 카드 3장 들어있음 |
| category | string [지갑·카드, 전자기기, 가방·파우치, 열쇠, 의류·액세서리, 기타] | O |  |
| found_date | string(date) | O | 2026-09-20 |
| location_name | string | O | 강남역 2번 출구 |
| lat | number | - | 37.4979 |
| lng | number | - | 127.0276 |
| storage_place | string | - | 역 분실물센터 |
| images | string[] | - |  |
| hashtags | string[] | - | #지갑,#검은색 |

- 응답: 200 수정됨 (Item) · 400 오류 (Error) · 401 오류 (Error) · 403 오류 (Error)

#### DELETE /api/items/{id}

- 설명: 습득물 삭제 (작성자)
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

- 응답: 200 삭제됨 · 400 오류 (Error) · 401 오류 (Error) · 403 오류 (Error)

### 2-3. LostReports — 분실 신고 · 자동 매칭

#### POST /api/lost-reports

- 설명: 분실 신고 등록 → 즉시 매칭 — 카테고리(30)·해시태그(20)·키워드(20)·날짜(15)·위치(15) 점수 합산, 색상 불일치 -50, 총점 50점 이상 + 내용 유사도(해시태그+키워드) 8점 이상 매칭
- 인증: Bearer 토큰(JWT) 필요

요청 본문 (LostReportInput)

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| title | string | O | 검정 가죽 반지갑 잃어버렸어요 |
| description | string | - |  |
| category | string | O | 지갑·카드 |
| lost_date | string(date) | O | 2026-09-19 |
| location_name | string | O | 강남역 |
| lat | number | - |  |
| lng | number | - |  |
| hashtags | string[] | - |  |

- 응답: 201 등록 + 매칭 결과 (object) · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/lost-reports/mine

- 설명: 내 분실 신고 목록
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/lost-reports/{id}/matches

- 설명: 매칭 결과 조회
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

- 응답: 200 성공 (object) · 400 오류 (Error) · 401 오류 (Error)

#### PUT /api/lost-reports/{id}/close

- 설명: 분실 신고 종료
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-4. Chat — 1:1 채팅 (실시간은 Socket.io)

#### GET /api/chat/rooms

- 설명: 채팅방 목록
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### POST /api/chat/rooms

- 설명: 채팅방 생성
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| item_id | string(uuid) | - |  |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/chat/unread-count

- 설명: 안 읽은 메시지 수
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/chat/rooms/{roomId}/messages

- 설명: 메시지 조회 (+읽음 처리)
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| roomId | path | string(uuid) | O |  |

- 응답: 200 성공 (Message[]) · 400 오류 (Error) · 401 오류 (Error) · 403 오류 (Error)

#### POST /api/chat/rooms/{roomId}/messages

- 설명: 메시지 전송 (스팸 필터, 실시간 전송)
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| roomId | path | string(uuid) | O |  |

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| content | string | - |  |

- 응답: 201 전송됨 (Message) · 400 오류 (Error) · 401 오류 (Error) · 403 오류 (Error)

#### POST /api/chat/rooms/{roomId}/resolve

- 설명: 수령 확인 · 해결 완료 (분실자만, 습득자 +200P)
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| roomId | path | string(uuid) | O |  |

- 응답: 200 해결 · 400 오류 (Error) · 401 오류 (Error) · 403 오류 (Error) · 409 오류 (Error)

### 2-5. Bookmarks — 게시물 저장

#### GET /api/bookmarks

- 설명: 저장한 게시물
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### POST /api/bookmarks/{itemId}

- 설명: 게시물 저장
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| itemId | path | string(uuid) | O |  |

- 응답: 201 저장됨 · 400 오류 (Error) · 401 오류 (Error) · 409 오류 (Error)

#### DELETE /api/bookmarks/{itemId}

- 설명: 저장 취소
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| itemId | path | string(uuid) | O |  |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-6. Reports — 게시물 신고

#### POST /api/reports

- 설명: 게시물 신고 (3회 누적 시 숨김)
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| item_id | string | - |  |
| reason | string | - | 허위 게시물 |
| description | string | - |  |

- 응답: 201 접수 · 400 오류 (Error) · 401 오류 (Error) · 409 오류 (Error)

#### GET /api/reports/reasons

- 설명: 신고 사유 목록
- 인증: 불필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-7. Notifications — 알림

#### GET /api/notifications

- 설명: 알림 목록 + 안 읽은 수
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### PUT /api/notifications/read-all

- 설명: 모두 읽음
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### PUT /api/notifications/{id}/read

- 설명: 읽음 처리
- 인증: Bearer 토큰(JWT) 필요

| 파라미터 | 위치 | 타입 | 필수 | 설명 |
|---|---|---|---|---|
| id | path | string(uuid) | O |  |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-8. Points — 포인트 · 신뢰온도

#### GET /api/points

- 설명: 내 포인트 · 온도 · 내역
- 인증: Bearer 토큰(JWT) 필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /api/points/shop

- 설명: 포인트 사용처 목록
- 인증: 불필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### POST /api/points/use

- 설명: 포인트 사용 (상단 노출 300P: 7일간 목록 맨 위 · 신뢰 인증 뱃지 500P)
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| name | string [게시물 상단 노출, 신뢰 인증 뱃지] | O | 게시물 상단 노출 |
| item_id | string(uuid) | - | 상단 노출할 내 게시물 (상단 노출일 때 필수) |

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

### 2-9. Upload — 이미지 업로드

#### POST /api/upload/images

- 설명: 이미지 업로드 (최대 5장, 5MB)
- 인증: Bearer 토큰(JWT) 필요

요청 본문

| 필드 | 타입 | 필수 | 예시 · 설명 |
|---|---|---|---|
| images | string(binary)[] | - |  |

- 응답: 200 업로드 URL (object) · 400 오류 (Error) · 401 오류 (Error)

### 2-10. Stats — 통계

#### GET /api/stats

- 설명: 메인 통계 (등록 수, 해결률 등)
- 인증: 불필요

- 응답: 200 성공 · 400 오류 (Error) · 401 오류 (Error)

#### GET /health

- 설명: 헬스 체크
- 인증: 불필요

- 응답: 200 정상

## 3. 데이터 모델

#### Error

| 필드 | 타입 | 예시 |
|---|---|---|
| error | string |  |

#### User

| 필드 | 타입 | 예시 |
|---|---|---|
| id | string(uuid) |  |
| phone | string |  |
| nickname | string |  |
| is_verified | boolean |  |
| points | integer |  |
| trust_temp | number |  |
| lat | number |  |
| lng | number |  |

#### ItemInput

| 필드 | 타입 | 예시 |
|---|---|---|
| title | string | 검은색 반지갑 |
| description | string | 카드 3장 들어있음 |
| category | string [지갑·카드, 전자기기, 가방·파우치, 열쇠, 의류·액세서리, 기타] |  |
| found_date | string(date) | 2026-09-20 |
| location_name | string | 강남역 2번 출구 |
| lat | number | 37.4979 |
| lng | number | 127.0276 |
| storage_place | string | 역 분실물센터 |
| images | string[] |  |
| hashtags | string[] | #지갑,#검은색 |

#### Item

| 필드 | 타입 | 예시 |
|---|---|---|

#### LostReportInput

| 필드 | 타입 | 예시 |
|---|---|---|
| title | string | 검정 가죽 반지갑 잃어버렸어요 |
| description | string |  |
| category | string | 지갑·카드 |
| lost_date | string(date) | 2026-09-19 |
| location_name | string | 강남역 |
| lat | number |  |
| lng | number |  |
| hashtags | string[] |  |

#### MatchedItem

| 필드 | 타입 | 예시 |
|---|---|---|

#### Message

| 필드 | 타입 | 예시 |
|---|---|---|
| id | string |  |
| room_id | string |  |
| sender_id | string |  |
| sender_nickname | string |  |
| content | string |  |
| type | string [text, system] |  |
| read_at | string |  |
| created_at | string |  |


## 4. 실시간 이벤트 (Socket.io)

접속 시 `auth.token`에 JWT를 넣어 인증한다. 인증에 실패하면 연결이 거부된다.

| 방향 | 이벤트 | 데이터 | 설명 |
|---|---|---|---|
| 클라이언트 → 서버 | `join_room` | roomId, ack | 채팅방 입장 (참여자만 허용) |
| 클라이언트 → 서버 | `leave_room` | roomId | 채팅방 퇴장 |
| 클라이언트 → 서버 | `typing` | roomId | 입력 중 표시 전달 |
| 서버 → 클라이언트 | `new_message` | 메시지 | 채팅방에 새 메시지 |
| 서버 → 클라이언트 | `messages_read` | room_id, reader_id | 상대가 메시지를 읽음 |
| 서버 → 클라이언트 | `chat_update` | room_id | 채팅 목록 · 안 읽은 수 갱신 |
| 서버 → 클라이언트 | `room_resolved` | room_id | 수령 확인으로 채팅방 종료 |
| 서버 → 클라이언트 | `notification` | 알림 | 새 매칭 · 채팅 요청 · 반환 완료 · 신고 처리 알림 |

메시지 저장은 REST(`POST /api/chat/rooms/{roomId}/messages`)에서 스팸 검사 후 처리하고, 통과한 메시지만 소켓으로 전달한다.
