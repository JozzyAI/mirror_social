// Types for seed "fake" mirror profiles — demo social pool data with no
// underlying real user. Mirrors the shape of `fake_mirror_profiles` columns
// (see supabase/migrations/20260621000001_fake_mirror_profiles.sql).

import type { BigFiveKey } from "@/lib/onboarding/schema";

export type FakeCloneIntent = "dating" | "friendship" | "networking";

// Lightweight, hand-curated facts about one fake clone. `build.ts` expands
// this into the full structured JSON columns, the same way real onboarding
// answers are expanded by `src/lib/mirror`.
export interface FakeCloneSeedInput {
  // Stable identifier owned by the seed script; the upsert key that makes
  // re-running the seed idempotent.
  seedKey: string;
  cloneName: string;
  city: string;
  ageRange: string;
  intent: FakeCloneIntent;
  chatStyle: string;
  initiationStyle: string;
  socialEnergy: number; // 1-5
  flirtingComfort: number; // 1-5
  bigFive: Record<BigFiveKey, number>;
  interests: string[];
  interestNotes: string;
  summary: string;
  lookingFor: string;
  idealConnection: string;
  dealbreakers: string[];
  privateBoundaries: string;
  topicsToAvoid: string[];
}

export interface FakeClonePersonality {
  summary: string;
  bigFive: Record<BigFiveKey, number>;
  socialEnergy: number;
  chatStyle: string;
}

export interface FakeCloneSocialStyle {
  initiationStyle: string;
  flirtingComfort: number;
  description: string;
}

export interface FakeClonePreferences {
  lookingFor: string;
  idealConnection: string;
  dealbreakers: string[];
}

export interface FakeCloneBoundaries {
  neverShare: string[];
  requiresUserApproval: string[];
  notes?: string;
}

// The fully-expanded row shape ready to upsert into `fake_mirror_profiles`.
export interface FakeCloneProfile {
  seedKey: string;
  cloneName: string;
  city: string;
  ageRange: string;
  intent: FakeCloneIntent;
  personality: FakeClonePersonality;
  interests: string[];
  socialStyle: FakeCloneSocialStyle;
  preferences: FakeClonePreferences;
  boundaries: FakeCloneBoundaries;
  embeddingText: string;
}
