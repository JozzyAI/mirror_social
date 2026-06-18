# Onboarding Questionnaire Manual Verification (JOZ-34)

Setup: copy `.env.example` to `.env.local`, fill in real Supabase credentials,
apply migrations (`supabase db push` or run the SQL in
`supabase/migrations/`), then `npm run dev`. Sign in (see
`MANUAL_VERIFICATION.md`) so you land on `/onboarding`.

## 1. Five steps present

1. On `/onboarding`, confirm the stepper shows five steps in order: **Basic
   intent**, **Personality**, **Interests**, **Social style**, **Boundaries**.
2. The progress bar and "Step X of 5" counter update as you advance.

## 2. Basic profile capture

1. Step 1 captures **nickname/display name**, **age range**, **city**, and
   **intent**. All are required.

## 3. Required-field validation

1. On step 1, leave a required field blank and click **Next** — an inline error
   appears and you are not advanced.
2. On the final step, the **privacy acknowledgement** checkbox is required.
3. Clicking **Finish** while any required field (on any step) is missing jumps
   to the first incomplete step and shows the error; submission is blocked.

## 4. Navigation preserves answers

1. Enter answers on several steps. Use **Back**, **Next**, and the stepper tabs
   to move around.
2. Confirm previously entered values (text, selections, sliders, chips) are all
   retained.

## 5. Resume an unfinished questionnaire

1. Fill out steps 1–3, then close the tab / navigate away without finishing.
2. Return to `/onboarding`. Confirm your answers are restored and you resume at
   the step you last reached.
3. In the Supabase SQL editor, confirm a draft row exists with `completed_at`
   still `NULL`:
   ```sql
   SELECT user_id, current_step, completed_at FROM public.onboarding_responses;
   ```

## 6. Submission stores structured answers

1. Complete all five steps and click **Finish** — you are redirected to
   `/clone`.
2. Confirm the stored row is structured per section and marked complete:
   ```sql
   SELECT basic, personality, interests, social_style, boundaries, completed_at
   FROM public.onboarding_responses;
   ```
   `completed_at` is set, and each JSONB column holds the matching section.

## 7. Edit after completion

1. Revisit `/onboarding`. A banner notes onboarding is complete; the final
   button reads **Save changes**.
2. Change an answer and save — the updated value persists in the row.

## 8. Responsive layout

1. With browser devtools, switch between a mobile viewport (~375px) and desktop.
2. On mobile the stepper wraps and the action buttons stack full-width; on
   desktop the form is centered with comfortable spacing. All controls remain
   usable in both.
