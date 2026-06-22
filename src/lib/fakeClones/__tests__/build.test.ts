import { describe, it, expect } from "vitest";
import { buildFakeCloneProfile } from "../build";
import type { FakeCloneSeedInput } from "../types";

function sampleSeed(overrides: Partial<FakeCloneSeedInput> = {}): FakeCloneSeedInput {
  return {
    seedKey: "dating-test",
    cloneName: "Alex",
    city: "Austin, TX",
    ageRange: "25-34",
    intent: "dating",
    chatStyle: "playful",
    initiationStyle: "initiator",
    socialEnergy: 4,
    flirtingComfort: 4,
    bigFive: {
      openness: 5,
      conscientiousness: 3,
      extraversion: 4,
      agreeableness: 4,
      neuroticism: 2,
    },
    interests: ["Music", "Travel"],
    interestNotes: "Loves live shows.",
    summary: "Warm and curious.",
    lookingFor: "A long-term partner.",
    idealConnection: "Someone who can banter back.",
    dealbreakers: ["Dishonesty"],
    privateBoundaries: "Don't push for video calls too soon.",
    topicsToAvoid: ["Ex-relationships"],
    ...overrides,
  };
}

describe("buildFakeCloneProfile", () => {
  it("carries demographic fields straight through", () => {
    const profile = buildFakeCloneProfile(sampleSeed());
    expect(profile.cloneName).toBe("Alex");
    expect(profile.city).toBe("Austin, TX");
    expect(profile.ageRange).toBe("25-34");
    expect(profile.intent).toBe("dating");
  });

  it("includes baseline never-share and approval rules plus the profile's own boundary", () => {
    const profile = buildFakeCloneProfile(sampleSeed());
    expect(profile.boundaries.neverShare).toContain("Home address or exact location");
    expect(
      profile.boundaries.neverShare.some((b) =>
        b.includes("Don't push for video calls too soon.")
      )
    ).toBe(true);
    expect(
      profile.boundaries.requiresUserApproval.some((b) =>
        b.includes("Ex-relationships")
      )
    ).toBe(true);
  });

  it("builds a social style description that reflects chat style and initiation", () => {
    const profile = buildFakeCloneProfile(sampleSeed());
    expect(profile.socialStyle.description).toContain("playful");
    expect(profile.socialStyle.description).toContain("Social energy 4/5");
    expect(profile.socialStyle.description).toContain("flirting comfort 4/5");
  });

  it("builds embedding text dense enough for downstream matching", () => {
    const profile = buildFakeCloneProfile(sampleSeed());
    expect(profile.embeddingText).toContain("Intent: Dating / romance");
    expect(profile.embeddingText).toContain("City: Austin, TX");
    expect(profile.embeddingText).toContain("Interests: Music, Travel");
  });

  it("is a pure function of its input (same seed -> same output)", () => {
    const seed = sampleSeed();
    expect(buildFakeCloneProfile(seed)).toEqual(buildFakeCloneProfile(seed));
  });
});
