-- Mirror profile review & approval
-- Migration: 20260618000005_mirror_profile_review
--
-- Adds the user-editable display fields shown on the /clone review page and the
-- explicit approval gate. A generated clone starts unapproved (status
-- 'building'); it only becomes 'active' in the social pool once the user
-- explicitly approves it. Editing any field re-opens approval, so an approved
-- clone always reflects exactly what the user signed off on.

ALTER TABLE mirror_profiles
  -- Display name shown for the clone (seeded from onboarding display name).
  ADD COLUMN clone_name       TEXT,
  -- Editable prose describing how the clone connects with others.
  ADD COLUMN social_style     TEXT,
  -- Editable prose describing what the user is looking for.
  ADD COLUMN looking_for      TEXT,
  -- The approval gate. Only an approved clone is active in the social pool.
  ADD COLUMN approved_by_user BOOLEAN     NOT NULL DEFAULT false,
  ADD COLUMN approved_at      TIMESTAMPTZ;

-- Speeds up "active social pool" lookups (approved + active clones).
CREATE INDEX mirror_profiles_approved_idx
  ON mirror_profiles (approved_by_user)
  WHERE approved_by_user = true;
