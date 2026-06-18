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
    onboarding/
      page.tsx           # Loads saved answers, renders the questionnaire
      OnboardingFlow.tsx # Client multi-step flow (navigation, validation, autosave)
      actions.ts         # Server actions: save draft, submit
  lib/
    onboarding/
      schema.ts      # Shared answer types, options, defaults, validation
    supabase/
      client.ts      # Browser Supabase client
      server.ts      # Server-side Supabase client (for Server Components / Route Handlers)
```

Onboarding answers are persisted per-section as JSONB in the
`onboarding_responses` table (see
`supabase/migrations/20260618000003_onboarding_responses.sql`). An unfinished
questionnaire is saved as a draft (`completed_at` is `NULL`) so users can resume
or edit later.
