# 잃어버리지마 — DB 설계서 (테이블 정의서)

- 작성일: 2026-12-10
- DBMS: PostgreSQL 16 (운영: Supabase, 서울 리전)
- 스크립트: `server/src/db/schema.sql` — `IF NOT EXISTS`로 작성되어 여러 번 실행해도 안전, 서버 시작 시 자동 적용
- 구성: 테이블 11개 (1학기 ERD 8개 + 2학기 추가 3개) · 인덱스 10개

## 1. 테이블 목록

| # | 테이블 | 설명 | 구분 |
|---|---|---|---|
| 1 | users | 회원 (휴대폰 인증, 포인트 · 신뢰온도 · 뱃지) | 1학기 ERD |
| 2 | sms_verifications | 인증번호 (5분 유효) | 1학기 ERD |
| 3 | items | 습득물 게시물 | 1학기 ERD |
| 4 | chat_rooms | 1:1 채팅방 (습득자 ↔ 분실자) | 1학기 ERD |
| 5 | messages | 채팅 메시지 | 1학기 ERD |
| 6 | reports | 게시물 신고 | 1학기 ERD |
| 7 | notifications | 알림 | 1학기 ERD |
| 8 | bookmarks | 저장한 게시물 | 1학기 ERD |
| 9 | point_history | 포인트 · 신뢰온도 변동 내역 | 2학기 추가 |
| 10 | lost_reports | 분실 신고 | 2학기 추가 |
| 11 | matches | 분실 신고 ↔ 습득물 매칭 결과 | 2학기 추가 |

## 2. 관계

| 관계 | 설명 |
|---|---|
| items.user_id → users.id | 삭제 시 함께 삭제 |
| chat_rooms.item_id → items.id | 삭제 시 함께 삭제 |
| chat_rooms.finder_id → users.id | 참조 |
| chat_rooms.loser_id → users.id | 참조 |
| messages.room_id → chat_rooms.id | 삭제 시 함께 삭제 |
| messages.sender_id → users.id | 참조 |
| reports.item_id → items.id | 삭제 시 함께 삭제 |
| reports.reporter_id → users.id | 참조 |
| notifications.user_id → users.id | 삭제 시 함께 삭제 |
| bookmarks.user_id → users.id | 삭제 시 함께 삭제 |
| bookmarks.item_id → items.id | 삭제 시 함께 삭제 |
| point_history.user_id → users.id | 삭제 시 함께 삭제 |
| lost_reports.user_id → users.id | 삭제 시 함께 삭제 |
| matches.lost_report_id → lost_reports.id | 삭제 시 함께 삭제 |
| matches.item_id → items.id | 삭제 시 함께 삭제 |

## 3. 테이블 상세

### 3-1. users — 회원 (휴대폰 인증, 포인트 · 신뢰온도 · 뱃지)

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| phone | VARCHAR(20) | UNIQUE NN |  |
| nickname | VARCHAR(50) |  |  |
| is_verified | BOOLEAN | DEFAULT FALSE |  |
| is_admin | BOOLEAN | DEFAULT FALSE |  |
| is_banned | BOOLEAN | DEFAULT FALSE |  |
| lat | DECIMAL(9,6) |  | 위도 |
| lng | DECIMAL(9,6) |  | 경도 |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |  |
| points | INTEGER | NN DEFAULT 0 (2학기 추가) | 보유 포인트 |
| trust_temp | DECIMAL(4,1) | NN DEFAULT 36.5 (2학기 추가) | 신뢰온도 (30.0~42.0, 시작 36.5) |
| has_badge | BOOLEAN | NN DEFAULT false (2학기 추가) | 신뢰 인증 뱃지 보유 |

### 3-2. sms_verifications — 인증번호 (5분 유효)

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| phone | VARCHAR(20) | NN |  |
| code | VARCHAR(6) | NN |  |
| expires_at | TIMESTAMPTZ | NN | 만료 시각 |
| used | BOOLEAN | DEFAULT FALSE |  |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-3. items — 습득물 게시물

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| user_id | UUID | NN FK → users.id (CASCADE) |  |
| title | VARCHAR(200) | NN |  |
| description | TEXT |  |  |
| category | VARCHAR(50) | NN |  |
| found_date | DATE | NN | 습득일 |
| location_name | VARCHAR(200) | NN |  |
| lat | DECIMAL(9,6) |  | 위도 |
| lng | DECIMAL(9,6) |  | 경도 |
| storage_place | VARCHAR(200) |  | 보관 장소 |
| images | TEXT[] | DEFAULT '{}' | 사진 URL 배열 (최대 5장) |
| hashtags | TEXT[] | DEFAULT '{}' | 해시태그 배열 |
| status | VARCHAR(20) | DEFAULT 'active' | 게시 상태 (기본 active, 숨김 · 삭제 · 반환 완료 시 변경) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |  |
| boosted_until | TIMESTAMPTZ |  (2학기 추가) | 상단 노출 종료 시각 (포인트 사용) |

### 3-4. chat_rooms — 1:1 채팅방 (습득자 ↔ 분실자)

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| item_id | UUID | NN FK → items.id (CASCADE) |  |
| finder_id | UUID | NN FK → users.id | 습득자 |
| loser_id | UUID | NN FK → users.id | 분실자 |
| status | VARCHAR(20) | DEFAULT 'open' | 채팅방 상태 (기본 open) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |
| resolved_at | TIMESTAMPTZ |  (2학기 추가) |  |

- 제약: UNIQUE (item_id, loser_id)

### 3-5. messages — 채팅 메시지

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| room_id | UUID | NN FK → chat_rooms.id (CASCADE) |  |
| sender_id | UUID | NN FK → users.id |  |
| content | TEXT | NN |  |
| type | VARCHAR(20) | DEFAULT 'text' |  |
| read_at | TIMESTAMPTZ |  | 읽은 시각 |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-6. reports — 게시물 신고

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| item_id | UUID | FK → items.id (CASCADE) |  |
| reporter_id | UUID | NN FK → users.id |  |
| reason | VARCHAR(50) | NN |  |
| description | TEXT |  |  |
| status | VARCHAR(20) | DEFAULT 'pending' | 처리 상태 (기본 pending) |
| resolved_at | TIMESTAMPTZ |  |  |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-7. notifications — 알림

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| user_id | UUID | NN FK → users.id (CASCADE) |  |
| type | VARCHAR(50) | NN |  |
| title | VARCHAR(200) |  |  |
| body | TEXT |  |  |
| read | BOOLEAN | DEFAULT FALSE |  |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-8. bookmarks — 저장한 게시물

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| user_id | UUID | NN FK → users.id (CASCADE) |  |
| item_id | UUID | NN FK → items.id (CASCADE) |  |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

- 제약: UNIQUE (user_id, item_id)

### 3-9. point_history — 포인트 · 신뢰온도 변동 내역

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| user_id | UUID | NN FK → users.id (CASCADE) |  |
| amount | INTEGER | NN |  |
| temp_delta | DECIMAL(3,1) | NN DEFAULT 0 | 온도 변화 |
| reason | VARCHAR(100) | NN |  |
| ref_id | UUID |  | 관련 게시물 · 채팅방 ID |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-10. lost_reports — 분실 신고

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| user_id | UUID | NN FK → users.id (CASCADE) |  |
| title | VARCHAR(200) | NN |  |
| description | TEXT |  |  |
| category | VARCHAR(50) | NN |  |
| lost_date | DATE | NN | 분실일 |
| location_name | VARCHAR(200) | NN |  |
| lat | DECIMAL(9,6) |  | 위도 |
| lng | DECIMAL(9,6) |  | 경도 |
| hashtags | TEXT[] | DEFAULT '{}' | 해시태그 배열 |
| status | VARCHAR(20) | DEFAULT 'open' | open · closed |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

### 3-11. matches — 분실 신고 ↔ 습득물 매칭 결과

| 컬럼 | 타입 | 제약 · 기본값 | 설명 |
|---|---|---|---|
| id | UUID | PK DEFAULT uuid_generate_v4() |  |
| lost_report_id | UUID | NN FK → lost_reports.id (CASCADE) |  |
| item_id | UUID | NN FK → items.id (CASCADE) |  |
| score | INTEGER | NN | 매칭 점수 (0~100) |
| score_detail | JSONB |  | 항목별 점수 (카테고리 · 해시태그 · 키워드 · 날짜 · 위치 · 색상) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |  |

- 제약: UNIQUE (lost_report_id, item_id)

## 4. 인덱스

| 인덱스 | 테이블 | 컬럼 | 용도 |
|---|---|---|---|
| idx_items_status_created | items | status, created_at DESC | 목록 최신순 조회 |
| idx_items_category | items | category | 카테고리 필터 · 매칭 후보 조회 |
| idx_items_hashtags | items | hashtags (GIN) | 해시태그 검색 (GIN) |
| idx_items_user | items | user_id | 내 게시물 조회 |
| idx_messages_room | messages | room_id, created_at | 채팅 메시지 조회 |
| idx_notifications_user | notifications | user_id, created_at DESC | 알림 목록 |
| idx_point_history_user | point_history | user_id, created_at DESC | 포인트 내역 |
| idx_lost_reports_status | lost_reports | status, category | 매칭 후보 분실 신고 조회 |
| idx_matches_report | matches | lost_report_id, score DESC | 매칭 결과 점수순 |
| uq_reports_item_reporter | reports | item_id, reporter_id · UNIQUE | 같은 사람 중복 신고 방지 |
