# Clone Profile Review & Approval Manual Verification (JOZ-36)

Setup: copy `.env.example` to `.env.local`, fill in real Supabase credentials,
apply migrations (`supabase db push` or run the SQL in `supabase/migrations/`,
including `20260618000005_mirror_profile_review.sql`), then `npm run dev`. Sign
in and complete onboarding (see `MANUAL_VERIFICATION_ONBOARDING.md`) so you land
on `/clone` with completed answers.

Automated coverage for the framework-agnostic pieces lives in
`src/lib/mirror/__tests__/review.test.ts` (`npm test`): deriving the editable
sections from onboarding answers + generation output, and validating/sanitizing
user edits (trimming, dropping blanks, required-field and boundary invariants).

## 1. Generate and display all sections

1. On `/clone`, if no clone exists yet, click **Generate clone profile**.
2. Confirm the page shows: **Clone name**, **Personality summary**,
   **Interests**, **Social style**, **Looking for**, and **Boundaries**
   (both "Never shared" and "Requires your approval" lists).

## 2. Unapproved clones are marked not active

1. Immediately after generating, confirm the status banner reads **"Not active
   in the social pool"** with the amber indicator.
2. In the Supabase SQL editor, confirm the row is unapproved and not active:
   ```sql
   SELECT clone_name, status, approved_by_user FROM public.mirror_profiles;
   ```
   `status` is `building` and `approved_by_user` is `false`.

## 3. Edit profile sections and boundaries

1. Click **Edit profile**. Change the clone name, personality summary, social
   style, and looking-for text; add/remove an interest; edit the "never shared"
   and "requires your approval" boundary lists (one item per line).
2. Click **Save changes**. The read view reflects every edit.
3. Validation: enter edit mode, clear the clone name (or remove all interests,
   or empty a boundary list) and **Save** — an inline error lists the problem and
   nothing is saved.

## 4. Edits require re-approval

1. Approve the clone (section 5), then **Edit profile** and save any change.
2. Confirm the banner flips back to **"Not active in the social pool"** and the
   **Approve clone** button is enabled again — edits re-open approval.

## 5. Explicit approval

1. Click **Approve clone**. The banner flips to **"Active in the social pool"**
   (green), and the button now reads **Approved** (disabled).
2. Confirm in SQL:
   ```sql
   SELECT status, approved_by_user, approved_at FROM public.mirror_profiles;
   ```
   `approved_by_user` is `true`, `status` is `active`, `approved_at` is set.

## 6. Regenerate from onboarding answers

1. Click **Regenerate from answers**. The profile is rebuilt from your current
   onboarding responses and reverts to **unapproved** (so a regenerated clone is
   never silently active).
2. To see a visible change, revisit `/onboarding`, change an answer (e.g. an
   interest or chat style), save, then return to `/clone` and regenerate — the
   corresponding section updates.

## 7. Persistence after refresh

1. After editing and approving, hard-refresh `/clone`.
2. Confirm your edited values, interests, boundaries, and the **Active in the
   social pool** state all persist.
