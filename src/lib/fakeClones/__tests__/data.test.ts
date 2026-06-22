import { describe, it, expect } from "vitest";
import { FAKE_CLONE_SEEDS } from "../data";
import { buildFakeCloneProfile } from "../build";
import type { FakeCloneIntent } from "../types";

// Patterns that would indicate a fake profile leaks real private contact
// information. None of these should ever appear in seed data.
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_PATTERN = /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const STREET_ADDRESS_PATTERN =
  /\d+\s+\w+\s+(street|st\.?|avenue|ave\.?|road|rd\.?|drive|dr\.?|lane|ln\.?|boulevard|blvd\.?)\b/i;

function allStrings(input: unknown): string[] {
  if (typeof input === "string") return [input];
  if (Array.isArray(input)) return input.flatMap(allStrings);
  if (input && typeof input === "object") {
    return Object.values(input as Record<string, unknown>).flatMap(allStrings);
  }
  return [];
}

describe("FAKE_CLONE_SEEDS", () => {
  it("seeds at least 30 fake profiles", () => {
    expect(FAKE_CLONE_SEEDS.length).toBeGreaterThanOrEqual(30);
  });

  it("seeds at least 10 profiles per intent (dating, friendship, networking)", () => {
    const counts: Record<FakeCloneIntent, number> = {
      dating: 0,
      friendship: 0,
      networking: 0,
    };
    for (const seed of FAKE_CLONE_SEEDS) counts[seed.intent] += 1;

    expect(counts.dating).toBeGreaterThanOrEqual(10);
    expect(counts.friendship).toBeGreaterThanOrEqual(10);
    expect(counts.networking).toBeGreaterThanOrEqual(10);
  });

  it("uses a unique seed_key per profile (the idempotent upsert key)", () => {
    const keys = FAKE_CLONE_SEEDS.map((s) => s.seedKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("only uses the three supported intents", () => {
    for (const seed of FAKE_CLONE_SEEDS) {
      expect(["dating", "friendship", "networking"]).toContain(seed.intent);
    }
  });

  it("gives every profile the required demographic and content fields", () => {
    for (const seed of FAKE_CLONE_SEEDS) {
      expect(seed.cloneName.trim()).not.toBe("");
      expect(seed.city.trim()).not.toBe("");
      expect(seed.ageRange.trim()).not.toBe("");
      expect(seed.interests.length).toBeGreaterThan(0);
      expect(seed.summary.trim()).not.toBe("");
      expect(seed.lookingFor.trim()).not.toBe("");
      expect(seed.topicsToAvoid.length).toBeGreaterThan(0);
    }
  });

  it("never contains real private contact information", () => {
    for (const seed of FAKE_CLONE_SEEDS) {
      for (const value of allStrings(seed)) {
        expect(value).not.toMatch(EMAIL_PATTERN);
        expect(value).not.toMatch(PHONE_PATTERN);
        expect(value).not.toMatch(STREET_ADDRESS_PATTERN);
      }
    }
  });

  it("expands every seed into a profile with non-empty JSON sections and embedding text", () => {
    for (const seed of FAKE_CLONE_SEEDS) {
      const profile = buildFakeCloneProfile(seed);

      expect(profile.seedKey).toBe(seed.seedKey);
      expect(profile.personality.summary).toBe(seed.summary);
      expect(Object.keys(profile.personality.bigFive)).toHaveLength(5);
      expect(profile.interests).toEqual(seed.interests);
      expect(profile.socialStyle.description.length).toBeGreaterThan(0);
      expect(profile.preferences.lookingFor).toBe(seed.lookingFor);
      expect(profile.boundaries.neverShare.length).toBeGreaterThan(0);
      expect(profile.boundaries.requiresUserApproval.length).toBeGreaterThan(0);
      expect(profile.embeddingText.length).toBeGreaterThan(0);
    }
  });
});
