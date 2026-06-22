# Mirror Social

MVP web app for Mirror Social — built with Next.js 16, TypeScript, and Supabase.

## Getting started

### Prerequisites

- Node.js 20.9.0+ (Next.js 16 requirement; `.nvmrc` pins to 20)
- A Supabase project (free tier works)

### Local setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy the example file and fill in your Supabase credentials:

   ```bash
   cp .env.example .env.local
   ```

   Open `.env.local` and set the following variables (find them in your Supabase project under **Settings → API**):

   | Variable | Description |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL, e.g. `https://xxxx.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anonymous (public) API key |

   > **Never** commit `.env.local` or any file containing real credentials. `.env.local` is already listed in `.gitignore`.

3. **Start the dev server**

   ```bash
   npm run dev
   ```

   The app will be available at [http://localhost:3000](http://localhost:3000).

### Other commands

| Command | Description |
|---|---|
| `npm run build` | Production build (also validates types) |
| `npm run start` | Serve the production build locally |
| `npm run lint` | ESLint via Next.js |
| `npm run type-check` | TypeScript type checking only (no emit) |
| `npm test` | Run unit tests (Vitest) |
| `npm run seed:fake-clones` | Seed/update the 36 fake mirror profiles used to populate the demo social pool (idempotent) |

### Optional environment variables

| Variable | Description |
|---|---|
| `MIRROR_LLM_PROVIDER` | LLM provider used to generate mirror profiles. Defaults to a deterministic, offline `mock` provider. Supported: `mock`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key, only needed to run `npm run seed:fake-clones` (bypasses RLS to write `fake_mirror_profiles`). Never expose to the browser. |

## Routes

| Path | Page |
|---|---|
| `/` | Landing page |
| `/login` | Authentication / login |
| `/onboarding` | Five-step onboarding questionnaire (resumable) |
| `/clone` | Clone profile setup |
| `/daily` | Daily report |
| `/matches` | Match list |
| `/chat` | Chat interface |
| `/settings` | User settings |
| `/admin/clones` | Internal clone list — every real + fake clone active in the social pool |

## Project structure

```
src/
  app/               # Next.js App Router pages
    layout.tsx       # Root layout
    page.tsx         # Landing page (/)
    login/
    onboarding/
    clone/
    daily/
    matches/
    chat/
    settings/
    admin/
      clones/
        page.tsx          # Internal real + fake clone list (read-only)
        clones.module.css
    onboarding/
      page.tsx           # Loads saved answers, renders the questionnaire
      OnboardingFlow.tsx # Client multi-step flow (navigation, validation, autosave)
      actions.ts         # Server actions: save draft, submit
    clone/
      page.tsx                 # Loads the clone profile + onboarding state, renders review UI
      CloneProfileManager.tsx  # Client: review/edit sections, regenerate, approve
      actions.ts               # Server actions: generate, update (edit), approve
  lib/
    onboarding/
      schema.ts      # Shared answer types, options, defaults, validation
    mirror/
      types.ts         # Mirror-profile input/output types
      provider.ts      # MirrorProfileProvider abstraction (returns raw response)
      validation.ts    # Validates raw provider responses into typed output
      review.ts        # Derives & sanitizes the user-editable profile sections
      mock-provider.ts # Deterministic, offline mock provider
      index.ts         # getMirrorProvider() + generateMirrorProfile() service
    fakeClones/
      types.ts   # Seed input + expanded fake clone profile types
      data.ts     # FAKE_CLONE_SEEDS — 36 curated demo profiles (12 per intent)
      build.ts    # Expands a seed input into the full JSON profile + embedding text
      index.ts
    adminClones/
      rows.ts    # Pure row-shaping for the /admin/clones table (real + fake)
      types.ts
      index.ts
    supabase/
      client.ts      # Browser Supabase client
      server.ts      # Server-side Supabase client (for Server Components / Route Handlers)
scripts/
  seed-fake-clones.ts  # Upserts FAKE_CLONE_SEEDS into fake_mirror_profiles (idempotent)
```

Onboarding answers are persisted per-section as JSONB in the
`onboarding_responses` table (see
`supabase/migrations/20260618000003_onboarding_responses.sql`). An unfinished
questionnaire is saved as a draft (`completed_at` is `NULL`) so users can resume
or edit later.

### Mirror profile generation

The `/clone` page turns a user's completed onboarding answers into an AI clone
("mirror profile") via an LLM provider abstraction (`src/lib/mirror`). Each
generation produces a user-facing summary, an internal clone policy, a safety
boundary (never-share and requires-user-approval categories), and embedding
text for downstream matching. Results are saved to the `mirror_profiles` table
(see `supabase/migrations/20260618000004_mirror_profile_generation.sql`). The
default `mock` provider is deterministic and makes no external calls, so the
feature works offline and in tests.

### Mirror profile review & approval

`/clone` is also where the user **reviews, edits, regenerates, and approves**
the clone before it can enter the social pool:

- The page displays the clone name, personality summary, interests, social
  style, looking-for preferences, and safety boundaries — derived from the
  onboarding answers and generation output (`src/lib/mirror/review.ts`).
- Users can edit every visible section (and the boundary lists) in place; edits
  are validated/sanitized server-side and re-open approval.
- Users can regenerate the profile from their current onboarding answers.
- A clone starts **unapproved** (`status = 'building'`, `approved_by_user =
  false`) and is clearly marked **not active in the social pool**. It only
  becomes active once the user **explicitly approves** it
  (`approved_by_user = true`, `status = 'active'`). Any later edit or regenerate
  reverts it to unapproved so an approved clone always reflects exactly what the
  user signed off on.

The editable fields and the approval gate are added by
`supabase/migrations/20260618000005_mirror_profile_review.sql`. See
`MANUAL_VERIFICATION_CLONE.md` for the documented edit / regenerate / approve
checks.
