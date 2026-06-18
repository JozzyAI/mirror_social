# Auth Manual Verification Steps (JOZ-33)

Setup: copy `.env.example` to `.env.local`, fill in real Supabase credentials, then `npm run dev`.

## 1. Sign up

1. Navigate to `http://localhost:3000/login`.
2. Fill in a new email + password (≥ 6 chars) under **Create Account** and submit.
3. **If email confirmation is disabled** (Supabase dashboard → Auth → Email Confirmations off): you are redirected to `/onboarding`. A row for your user exists in `public.users`.
4. **If email confirmation is enabled**: a "Check your email…" message is shown. Click the link in the email; you land on `/auth/callback` which exchanges the code, upserts the `users` row, and redirects to `/onboarding`.

## 2. Session persistence

1. While signed in, refresh the page on any protected route — you remain on the same page.
2. Open a new tab to the same route — you remain authenticated.

## 3. Protected route redirect

1. Sign out (button in the navbar).
2. Directly visit `/onboarding`, `/clone`, `/daily`, `/matches`, `/chat`, or `/settings`.
3. Each redirects to `/login` immediately.

## 4. Sign in

1. On `/login`, enter credentials under **Sign In**.
2. On success: redirected to `/onboarding`.
3. With wrong credentials: an inline error message is displayed.

## 5. Logout

1. While authenticated, click **Sign Out** in the navbar.
2. Session is cleared; browser redirects to `/login`.
3. Revisiting a protected route redirects back to `/login`.

## 6. users table row

After any sign-in or sign-up, run in the Supabase SQL editor:
```sql
SELECT * FROM public.users;
```
Confirm exactly one row per authenticated user (no duplicates on repeated logins).
