// Public entry point for the fake mirror profile seed data.
//
// `FAKE_CLONE_SEEDS` holds the curated, lightweight facts for every demo
// clone; `buildFakeCloneProfile` expands one into the full row shape stored on
// `fake_mirror_profiles`. Used by the seed script (scripts/seed-fake-clones.ts)
// and the internal clone list page.

export { buildFakeCloneProfile } from "./build";
export { FAKE_CLONE_SEEDS } from "./data";
export type {
  FakeCloneBoundaries,
  FakeCloneIntent,
  FakeClonePersonality,
  FakeClonePreferences,
  FakeCloneProfile,
  FakeCloneSeedInput,
  FakeCloneSocialStyle,
} from "./types";
