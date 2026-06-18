-- Onboarding questionnaire responses
-- Migration: 20260618000003_onboarding_responses
--
-- Stores the five-step onboarding questionnaire answers in a structured,
-- per-section JSONB layout suitable for downstream clone generation.
-- One row per user; supports resuming/editing an unfinished questionnaire via
-- `current_step` and a null `completed_at`.

CREATE TABLE onboarding_responses (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,

  -- Structured answers, one section per questionnaire step.
  basic         JSONB       NOT NULL DEFAULT '{}',  -- nickname/display name, age range, city, intent
  personality   JSONB       NOT NULL DEFAULT '{}',  -- personality summary, Big Five lite, social energy, chat style
  interests     JSONB       NOT NULL DEFAULT '{}',  -- interest topics, preferences
  social_style  JSONB       NOT NULL DEFAULT '{}',  -- flirting comfort, initiation style
  boundaries    JSONB       NOT NULL DEFAULT '{}',  -- private boundaries, topics to avoid, privacy acknowledgement

  -- Resume support: index of the step the user last reached (0-based).
  current_step  INTEGER     NOT NULL DEFAULT 0,
  -- Set once the questionnaire is submitted with all required fields present.
  completed_at  TIMESTAMPTZ,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX onboarding_responses_user_id_idx ON onboarding_responses (user_id);

CREATE TRIGGER onboarding_responses_updated_at
  BEFORE UPDATE ON onboarding_responses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE onboarding_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "onboarding_responses: owner read/write" ON onboarding_responses
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
