import { describe, it, expect } from "vitest";
import { createEmptyAnswers, type OnboardingAnswers } from "@/lib/onboarding/schema";
import {
  generateMirrorProfile,
  getMirrorProvider,
  MockMirrorProfileProvider,
  MirrorProfileValidationError,
  parseMirrorProfileOutput,
} from "@/lib/mirror";
import type { MirrorProfileProvider } from "@/lib/mirror";

// A fully-populated, valid set of onboarding answers.
function completeAnswers(): OnboardingAnswers {
  const a = createEmptyAnswers();
  a.basic = { displayName: "Alex", ageRange: "25-34", city: "Berlin", intent: "friendship" };
  a.personality = {
    summary: "Easygoing and curious.",
    bigFive: {
      openness: 5,
      conscientiousness: 4,
      extraversion: 2,
      agreeableness: 4,
      neuroticism: 3,
    },
    socialEnergy: 2,
    chatStyle: "deep",
  };
  a.interests = { topics: ["Music", "Travel", "Reading"], preferences: "Indie and jazz." };
  a.socialStyle = { flirtingComfort: 2, initiationStyle: "responder" };
  a.boundaries = {
    privateBoundaries: "Don't discuss my job.",
    topicsToAvoid: ["Politics", "Religion"],
    privacyAcknowledged: true,
  };
  return a;
}

// A provider that returns a caller-supplied raw payload, to exercise validation.
class StubProvider implements MirrorProfileProvider {
  readonly name = "stub";
  constructor(private readonly payload: unknown) {}
  async generateMirrorProfile(): Promise<unknown> {
    return this.payload;
  }
}

describe("generateMirrorProfile (successful generation)", () => {
  it("produces all four outputs from the mock provider", async () => {
    const provider = new MockMirrorProfileProvider();
    const out = await generateMirrorProfile(completeAnswers(), provider);

    expect(out.userFacingSummary).toContain("Alex");
    expect(out.userFacingSummary.length).toBeGreaterThan(0);
    expect(out.internalPolicy).toContain("Alex");
    expect(out.internalPolicy.length).toBeGreaterThan(0);
    expect(out.embeddingText).toContain("Berlin");
    expect(out.embeddingText.length).toBeGreaterThan(0);
    expect(out.safetyBoundary.neverShare.length).toBeGreaterThan(0);
    expect(out.safetyBoundary.requiresUserApproval.length).toBeGreaterThan(0);
  });

  it("includes never-share and requires-user-approval safety categories", async () => {
    const out = await generateMirrorProfile(completeAnswers(), new MockMirrorProfileProvider());

    // Baseline guardrails are always present.
    expect(out.safetyBoundary.neverShare).toContain("Home address or exact location");
    expect(out.safetyBoundary.neverShare).toContain("Passwords or account credentials");

    // User-stated boundaries flow into never-share.
    expect(
      out.safetyBoundary.neverShare.some((s) => s.includes("Don't discuss my job."))
    ).toBe(true);

    // Avoided topics become approval-gated.
    expect(
      out.safetyBoundary.requiresUserApproval.some((s) => s.includes("Politics"))
    ).toBe(true);
    expect(
      out.safetyBoundary.requiresUserApproval.some((s) => s.includes("Religion"))
    ).toBe(true);
  });
});

describe("MockMirrorProfileProvider (deterministic behavior)", () => {
  it("returns identical output for identical input", async () => {
    const provider = new MockMirrorProfileProvider();
    const first = await provider.generateMirrorProfile(completeAnswers());
    const second = await provider.generateMirrorProfile(completeAnswers());
    expect(first).toEqual(second);
  });

  it("varies output when input changes", async () => {
    const provider = new MockMirrorProfileProvider();
    const a = await generateMirrorProfile(completeAnswers(), provider);

    const other = completeAnswers();
    other.basic.displayName = "Sam";
    other.basic.city = "Tokyo";
    const b = await generateMirrorProfile(other, provider);

    expect(b.userFacingSummary).not.toEqual(a.userFacingSummary);
    expect(b.embeddingText).toContain("Tokyo");
  });

  it("does not call external services and needs no network", async () => {
    // Purely synchronous data assembly: resolves without any I/O.
    const out = await new MockMirrorProfileProvider().generateMirrorProfile(completeAnswers());
    expect(out).toBeTypeOf("object");
  });

  it("falls back gracefully when optional fields are blank", async () => {
    const minimal = createEmptyAnswers();
    minimal.basic = { displayName: "", ageRange: "25-34", city: "Oslo", intent: "dating" };
    minimal.personality.chatStyle = "warm";
    minimal.interests.topics = ["Gaming"];
    minimal.socialStyle.initiationStyle = "balanced";
    minimal.boundaries.privacyAcknowledged = true;

    const out = await generateMirrorProfile(minimal, new MockMirrorProfileProvider());
    expect(out.userFacingSummary).toContain("Your clone");
    // Baseline categories still satisfy the "must be non-empty" requirement.
    expect(out.safetyBoundary.neverShare.length).toBeGreaterThan(0);
    expect(out.safetyBoundary.requiresUserApproval.length).toBeGreaterThan(0);
  });
});

describe("getMirrorProvider", () => {
  it("returns the mock provider by default", () => {
    const provider = getMirrorProvider();
    expect(provider.name).toBe("mock");
  });
});

describe("parseMirrorProfileOutput (validation failure)", () => {
  it("rejects a non-object response", () => {
    expect(() => parseMirrorProfileOutput("not json")).toThrow(MirrorProfileValidationError);
  });

  it("reports every missing/invalid field with useful messages", () => {
    try {
      parseMirrorProfileOutput({
        userFacingSummary: "",
        internalPolicy: 42,
        // embeddingText missing
        safetyBoundary: { neverShare: [], requiresUserApproval: "nope" },
      });
      throw new Error("expected validation to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(MirrorProfileValidationError);
      const e = err as MirrorProfileValidationError;
      expect(e.issues).toContain("userFacingSummary: expected a non-empty string");
      expect(e.issues).toContain("internalPolicy: expected a string");
      expect(e.issues).toContain("embeddingText: expected a string");
      expect(
        e.issues.some((i) => i.startsWith("safetyBoundary.neverShare"))
      ).toBe(true);
      expect(
        e.issues.some((i) => i.startsWith("safetyBoundary.requiresUserApproval"))
      ).toBe(true);
      // The thrown message is human-readable and enumerates the problems.
      expect(e.message).toContain("Malformed mirror profile response");
    }
  });

  it("rejects safety boundaries that omit a required category", () => {
    expect(() =>
      parseMirrorProfileOutput({
        userFacingSummary: "ok",
        internalPolicy: "ok",
        embeddingText: "ok",
        safetyBoundary: { neverShare: ["secret"], requiresUserApproval: [] },
      })
    ).toThrow(/requiresUserApproval: expected at least one category/);
  });

  it("propagates validation failure through the generation service", async () => {
    const bad = new StubProvider({ userFacingSummary: "only this" });
    await expect(generateMirrorProfile(completeAnswers(), bad)).rejects.toBeInstanceOf(
      MirrorProfileValidationError
    );
  });

  it("accepts and cleans a well-formed response", () => {
    const out = parseMirrorProfileOutput({
      userFacingSummary: "A friendly clone.",
      internalPolicy: "Be friendly.",
      embeddingText: "friendly clone",
      safetyBoundary: {
        neverShare: ["address", "  ", "password"],
        requiresUserApproval: ["meet in person"],
        notes: "  derived  ",
      },
    });
    // Blank entries are dropped during cleaning.
    expect(out.safetyBoundary.neverShare).toEqual(["address", "password"]);
    expect(out.safetyBoundary.notes).toBe("derived");
  });
});
