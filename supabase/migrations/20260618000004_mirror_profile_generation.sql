-- Mirror profile generation outputs
-- Migration: 20260618000004_mirror_profile_generation
--
-- Extends mirror_profiles with the LLM-generated fields produced from a user's
-- onboarding answers: a user-facing summary, the internal clone policy, the
-- machine-usable safety boundary, and the embedding text used for matching.
--
-- A user has exactly one mirror profile, so a UNIQUE constraint on user_id is
-- added to support idempotent upserts (onConflict: user_id) from the generation
-- server action.

ALTER TABLE mirror_profiles
  ADD COLUMN user_facing_summary TEXT,
  ADD COLUMN internal_policy     TEXT,
  -- { neverShare: string[], requiresUserApproval: string[], notes?: string }
  ADD COLUMN safety_boundary     JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN embedding_text      TEXT,
  -- Provenance: which provider produced the current generation, and when.
  ADD COLUMN generation_provider TEXT,
  ADD COLUMN generated_at        TIMESTAMPTZ;

-- One mirror profile per user. Existing rows are unaffected; new generations
-- upsert on this key.
ALTER TABLE mirror_profiles
  ADD CONSTRAINT mirror_profiles_user_id_unique UNIQUE (user_id);
