// Seeds the demo social pool with fake mirror profiles.
//
// Idempotent: each row is upserted on `seed_key` (the stable identifier
// assigned to every entry in `src/lib/fakeClones/data.ts`), so re-running this
// script updates the existing 36 rows in place instead of creating duplicates.
//
// Requires a service role key because `fake_mirror_profiles` only grants
// `authenticated` read access via RLS (see
// supabase/migrations/20260621000001_fake_mirror_profiles.sql) — the service
// role bypasses RLS for writes.
//
// Usage:
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:fake-clones

import { createClient } from "@supabase/supabase-js";
import { buildFakeCloneProfile, FAKE_CLONE_SEEDS } from "@/lib/fakeClones";
import type { FakeCloneProfile } from "@/lib/fakeClones";

function toRow(profile: FakeCloneProfile) {
  return {
    seed_key: profile.seedKey,
    clone_name: profile.cloneName,
    city: profile.city,
    age_range: profile.ageRange,
    intent: profile.intent,
    personality: profile.personality,
    interests: profile.interests,
    social_style: profile.socialStyle,
    preferences: profile.preferences,
    boundaries: profile.boundaries,
    embedding_text: profile.embeddingText,
  };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. " +
        "Set both (see .env.example) before running the seed script."
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const rows = FAKE_CLONE_SEEDS.map((seed) => toRow(buildFakeCloneProfile(seed)));

  const { data, error } = await supabase
    .from("fake_mirror_profiles")
    .upsert(rows, { onConflict: "seed_key" })
    .select("seed_key");

  if (error) {
    console.error("Failed to seed fake mirror profiles:", error.message);
    process.exit(1);
  }

  console.log(`Seeded ${data?.length ?? rows.length} fake mirror profiles.`);
}

main();
