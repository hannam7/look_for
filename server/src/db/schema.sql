CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone       VARCHAR(20) UNIQUE NOT NULL,
  nickname    VARCHAR(50),
  is_verified BOOLEAN DEFAULT FALSE,
  is_admin    BOOLEAN DEFAULT FALSE,
  is_banned   BOOLEAN DEFAULT FALSE,
  lat         DECIMAL(9,6),
  lng         DECIMAL(9,6),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sms_verifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone      VARCHAR(20) NOT NULL,
  code       VARCHAR(6) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS items (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR(200) NOT NULL,
  description   TEXT,
  category      VARCHAR(50) NOT NULL,
  found_date    DATE NOT NULL,
  location_name VARCHAR(200) NOT NULL,
  lat           DECIMAL(9,6),
  lng           DECIMAL(9,6),
  storage_place VARCHAR(200),
  images        TEXT[] DEFAULT '{}',
  hashtags      TEXT[] DEFAULT '{}',
  status        VARCHAR(20) DEFAULT 'active',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_rooms (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_id    UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  finder_id  UUID NOT NULL REFERENCES users(id),
  loser_id   UUID NOT NULL REFERENCES users(id),
  status     VARCHAR(20) DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(item_id, loser_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id    UUID NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id  UUID NOT NULL REFERENCES users(id),
  content    TEXT NOT NULL,
  type       VARCHAR(20) DEFAULT 'text',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_id     UUID REFERENCES items(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id),
  reason      VARCHAR(50) NOT NULL,
  description TEXT,
  status      VARCHAR(20) DEFAULT 'pending',
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(50) NOT NULL,
  title      VARCHAR(200),
  body       TEXT,
  read       BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id    UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, item_id)
);

-- =====================================================================
-- 2학기 확장 (재실행 안전: IF NOT EXISTS)
-- =====================================================================

-- 포인트 · 신뢰온도
ALTER TABLE users ADD COLUMN IF NOT EXISTS points     INTEGER      NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS trust_temp DECIMAL(4,1) NOT NULL DEFAULT 36.5;

ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- 포인트 적립/사용 내역
CREATE TABLE IF NOT EXISTS point_history (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     INTEGER NOT NULL,
  temp_delta DECIMAL(3,1) NOT NULL DEFAULT 0,
  reason     VARCHAR(100) NOT NULL,
  ref_id     UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 분실 신고 (잃어버린 사람이 등록)
CREATE TABLE IF NOT EXISTS lost_reports (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR(200) NOT NULL,
  description   TEXT,
  category      VARCHAR(50) NOT NULL,
  lost_date     DATE NOT NULL,
  location_name VARCHAR(200) NOT NULL,
  lat           DECIMAL(9,6),
  lng           DECIMAL(9,6),
  hashtags      TEXT[] DEFAULT '{}',
  status        VARCHAR(20) DEFAULT 'open',   -- open | closed
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 분실 신고 ↔ 습득물 매칭 결과
CREATE TABLE IF NOT EXISTS matches (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lost_report_id UUID NOT NULL REFERENCES lost_reports(id) ON DELETE CASCADE,
  item_id        UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  score          INTEGER NOT NULL,
  score_detail   JSONB,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(lost_report_id, item_id)
);

-- 조회 성능 인덱스
CREATE INDEX IF NOT EXISTS idx_items_status_created ON items(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_category       ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_hashtags       ON items USING GIN(hashtags);
CREATE INDEX IF NOT EXISTS idx_items_user           ON items(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_room        ON messages(room_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_point_history_user   ON point_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lost_reports_status  ON lost_reports(status, category);
CREATE INDEX IF NOT EXISTS idx_matches_report       ON matches(lost_report_id, score DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reports_item_reporter ON reports(item_id, reporter_id);

-- 포인트 사용 기능 (11월 추가)
ALTER TABLE items ADD COLUMN IF NOT EXISTS boosted_until TIMESTAMPTZ;   -- 상단 노출 종료 시각
ALTER TABLE users ADD COLUMN IF NOT EXISTS has_badge BOOLEAN NOT NULL DEFAULT false; -- 신뢰 인증 뱃지
