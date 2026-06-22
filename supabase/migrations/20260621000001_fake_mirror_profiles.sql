-- Fake mirror profiles (seed / demo social pool data)
-- Migration: 20260621000001_fake_mirror_profiles
--
-- Real mirror profiles (`mirror_profiles`) belong to exactly one authenticated
-- user (`user_id` is unique, FK'd to `users`/`auth.users`). Fake profiles exist
-- purely to populate the demo social pool and have no underlying user, so they
-- live in their own table rather than overloading `mirror_profiles`.
--
-- `seed_key` is a stable, human-readable identifier (e.g. "dating-01") owned by
-- the seed script. Upserting on this unique key is what makes re-running the
-- seed script idempotent: each run updates the same rows instead of inserting
-- duplicates.

CREATE TABLE fake_mirror_profiles (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  seed_key        TEXT        NOT NULL UNIQUE,
  clone_name      TEXT        NOT NULL,
  city            TEXT        NOT NULL,
  age_range       TEXT,
  intent          TEXT        NOT NULL
                    CHECK (intent IN ('dating', 'friendship', 'networking')),
  -- { bigFive: {...}, socialEnergy, chatStyle, summary }
  personality     JSONB       NOT NULL DEFAULT '{}',
  -- string[] of topics
  interests       JSONB       NOT NULL DEFAULT '[]',
  -- { initiationStyle, flirtingComfort, description }
  social_style    JSONB       NOT NULL DEFAULT '{}',
  -- { lookingFor, dealbreakers, idealConnection }
  preferences     JSONB       NOT NULL DEFAULT '{}',
  -- { neverShare: string[], requiresUserApproval: string[], notes? }
  boundaries      JSONB       NOT NULL DEFAULT '{}',
  embedding_text  TEXT        NOT NULL,
  -- Seed data is demo content curated to already be pool-ready; the column
  -- still exists (and is shown in the admin clone list) so fake and real rows
  -- share the same "approval status" concept.
  approved        BOOLEAN     NOT NULL DEFAULT true,
  status          TEXT        NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX fake_mirror_profiles_intent_idx ON fake_mirror_profiles (intent);

CREATE TRIGGER fake_mirror_profiles_updated_at
  BEFORE UPDATE ON fake_mirror_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE fake_mirror_profiles ENABLE ROW LEVEL SECURITY;

-- Fake clones aren't owned by anyone; any signed-in user may view the social
-- pool. Writes go through the seed script with the service role key, which
-- bypasses RLS, so no write policy is defined here.
CREATE POLICY "fake_mirror_profiles: authenticated read" ON fake_mirror_profiles
  FOR SELECT
  USING (auth.role() = 'authenticated');
