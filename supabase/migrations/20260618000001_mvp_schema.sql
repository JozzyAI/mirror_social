-- Mirror Social MVP Schema
-- Migration: 20260618000001_mvp_schema

-- ─────────────────────────────────────────────────────────────────────────────
-- Helper: auto-update updated_at
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─────────────────────────────────────────────────────────────────────────────
-- users
-- Extends Supabase auth.users with app-level profile data.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE users (
  id            UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT        UNIQUE NOT NULL,
  display_name  TEXT,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users: owner read/write" ON users
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ─────────────────────────────────────────────────────────────────────────────
-- mirror_profiles
-- AI clone/mirror profile for each user.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE mirror_profiles (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bio                   TEXT,
  personality_summary   TEXT,
  communication_style   TEXT,
  interests             TEXT[]      DEFAULT '{}',
  status                TEXT        NOT NULL DEFAULT 'building'
                          CHECK (status IN ('building', 'active', 'inactive')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX mirror_profiles_user_id_idx ON mirror_profiles (user_id);

CREATE TRIGGER mirror_profiles_updated_at
  BEFORE UPDATE ON mirror_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE mirror_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mirror_profiles: owner read/write" ON mirror_profiles
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- clone_memories
-- Individual memory entries attached to a mirror profile.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE clone_memories (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  mirror_profile_id UUID        NOT NULL REFERENCES mirror_profiles(id) ON DELETE CASCADE,
  memory_type       TEXT        NOT NULL
                      CHECK (memory_type IN ('experience', 'preference', 'behavior', 'relationship')),
  content           TEXT        NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX clone_memories_mirror_profile_id_idx ON clone_memories (mirror_profile_id);

ALTER TABLE clone_memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clone_memories: owner read/write" ON clone_memories
  USING (
    mirror_profile_id IN (
      SELECT id FROM mirror_profiles WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    mirror_profile_id IN (
      SELECT id FROM mirror_profiles WHERE user_id = auth.uid()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- clone_relationships
-- Tracks the relationship state between two mirror profiles.
-- clone_a_id < clone_b_id ensures a single canonical row per pair.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE clone_relationships (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  clone_a_id        UUID        NOT NULL REFERENCES mirror_profiles(id) ON DELETE CASCADE,
  clone_b_id        UUID        NOT NULL REFERENCES mirror_profiles(id) ON DELETE CASCADE,
  relationship_score FLOAT,
  interaction_count  INTEGER     NOT NULL DEFAULT 0,
  status            TEXT        NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'active', 'ended')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clone_relationships_ordered CHECK (clone_a_id < clone_b_id),
  CONSTRAINT clone_relationships_unique_pair UNIQUE (clone_a_id, clone_b_id)
);

CREATE INDEX clone_relationships_clone_a_id_idx ON clone_relationships (clone_a_id);
CREATE INDEX clone_relationships_clone_b_id_idx ON clone_relationships (clone_b_id);

CREATE TRIGGER clone_relationships_updated_at
  BEFORE UPDATE ON clone_relationships
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE clone_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clone_relationships: participant read" ON clone_relationships
  FOR SELECT USING (
    clone_a_id IN (SELECT id FROM mirror_profiles WHERE user_id = auth.uid())
    OR
    clone_b_id IN (SELECT id FROM mirror_profiles WHERE user_id = auth.uid())
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- simulated_conversations
-- AI-to-AI conversations between two clones.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE simulated_conversations (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  clone_relationship_id UUID        NOT NULL REFERENCES clone_relationships(id) ON DELETE CASCADE,
  messages              JSONB       NOT NULL DEFAULT '[]',
  summary               TEXT,
  compatibility_score   FLOAT,
  status                TEXT        NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX simulated_conversations_clone_relationship_id_idx
  ON simulated_conversations (clone_relationship_id);

CREATE TRIGGER simulated_conversations_updated_at
  BEFORE UPDATE ON simulated_conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE simulated_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "simulated_conversations: participant read" ON simulated_conversations
  FOR SELECT USING (
    clone_relationship_id IN (
      SELECT id FROM clone_relationships
      WHERE
        clone_a_id IN (SELECT id FROM mirror_profiles WHERE user_id = auth.uid())
        OR
        clone_b_id IN (SELECT id FROM mirror_profiles WHERE user_id = auth.uid())
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- daily_reports
-- Per-user daily summary with top match suggestions.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE daily_reports (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_date DATE        NOT NULL,
  content     JSONB       NOT NULL DEFAULT '{}',
  top_matches JSONB       NOT NULL DEFAULT '[]',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT daily_reports_unique_user_date UNIQUE (user_id, report_date)
);

CREATE INDEX daily_reports_user_id_date_idx ON daily_reports (user_id, report_date DESC);

ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "daily_reports: owner read" ON daily_reports
  FOR SELECT USING (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- user_feedback
-- User ratings/reactions on matches, conversations, reports, and clones.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE user_feedback (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type   TEXT        NOT NULL
                  CHECK (target_type IN ('match', 'conversation', 'report', 'clone')),
  target_id     UUID        NOT NULL,
  feedback_type TEXT        NOT NULL
                  CHECK (feedback_type IN ('like', 'dislike', 'skip', 'report', 'flag')),
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX user_feedback_user_id_idx ON user_feedback (user_id);
CREATE INDEX user_feedback_target_idx  ON user_feedback (target_type, target_id);

ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_feedback: owner read/write" ON user_feedback
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- mutual_matches
-- Created when both users' clones show sufficient compatibility.
-- user_a_id < user_b_id enforces a single canonical row per pair.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE mutual_matches (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clone_relationship_id UUID        REFERENCES clone_relationships(id) ON DELETE SET NULL,
  compatibility_score   FLOAT,
  status                TEXT        NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'active', 'unmatched', 'blocked')),
  matched_at            TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT mutual_matches_ordered CHECK (user_a_id < user_b_id),
  CONSTRAINT mutual_matches_unique_pair UNIQUE (user_a_id, user_b_id)
);

CREATE INDEX mutual_matches_user_a_id_idx ON mutual_matches (user_a_id);
CREATE INDEX mutual_matches_user_b_id_idx ON mutual_matches (user_b_id);
CREATE INDEX mutual_matches_status_idx    ON mutual_matches (status);

CREATE TRIGGER mutual_matches_updated_at
  BEFORE UPDATE ON mutual_matches
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE mutual_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mutual_matches: participant read" ON mutual_matches
  FOR SELECT USING (
    user_a_id = auth.uid() OR user_b_id = auth.uid()
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- human_messages
-- Real messages sent between matched humans (not clone-to-clone).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE human_messages (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id   UUID        NOT NULL REFERENCES mutual_matches(id) ON DELETE CASCADE,
  sender_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT        NOT NULL,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX human_messages_match_id_idx   ON human_messages (match_id, created_at DESC);
CREATE INDEX human_messages_sender_id_idx  ON human_messages (sender_id);

ALTER TABLE human_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "human_messages: participant read/write" ON human_messages
  USING (
    match_id IN (
      SELECT id FROM mutual_matches
      WHERE user_a_id = auth.uid() OR user_b_id = auth.uid()
    )
  )
  WITH CHECK (
    sender_id = auth.uid()
    AND match_id IN (
      SELECT id FROM mutual_matches
      WHERE user_a_id = auth.uid() OR user_b_id = auth.uid()
    )
  );
