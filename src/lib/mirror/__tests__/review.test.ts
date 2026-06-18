import { describe, it, expect } from "vitest";
import { createEmptyAnswers, type OnboardingAnswers } from "@/lib/onboarding/schema";
import {
  deriveEditableProfile,
  sanitizeEditableProfile,
  generateMirrorProfile,
  MockMirrorProfileProvider,
  type EditableMirrorProfile,
} from "@/lib/mirror";
import type { MirrorProfileOutput } from "@/lib/mirror";

function completeAnswers(): OnboardingAnswers {
  const a = createEmptyAnswers();
  a.basic = { displayName: "Alex", ageRange: "25-34", city: "Berlin", intent: "friendship" };
  a.personality.chatStyle = "deep";
  a.personality.socialEnergy = 2;
  a.interests = { topics: ["Music", "Travel"], preferences: "Indie and jazz." };
  a.socialStyle = { flirtingComfort: 2, initiationStyle: "responder" };
  a.boundaries = {
    privateBoundaries: "Don't discuss my job.",
    topicsToAvoid: ["Politics"],
    privacyAcknowledged: true,
  };
  return a;
}

async function outputFor(answers: OnboardingAnswers): Promise<MirrorProfileOutput> {
  return generateMirrorProfile(answers, new MockMirrorProfileProvider());
}

describe("deriveEditableProfile", () => {
  it("derives every visible section from answers + generation output", async () => {
    const answers = completeAnswers();
    const out = await outputFor(answers);
    const fields = deriveEditableProfile(answers, out);

    expect(fields.cloneName).toBe("Alex");
    expect(fields.interests).toEqual(["Music", "Travel"]);
    expect(fields.socialStyle).toContain("deep");
    expect(fields.socialStyle).toContain("Social energy 2/5");
    expect(fields.lookingFor).toContain("Make new friends");
    expect(fields.lookingFor).toContain("Indie and jazz.");
    // Boundaries flow straight through from the validated generation output.
    expect(fields.boundaries.neverShare.length).toBeGreaterThan(0);
    expect(fields.boundaries.requiresUserApproval.length).toBeGreaterThan(0);
  });

  it("prefers the user's self-description for the personality summary", async () => {
    const answers = completeAnswers();
    answers.personality.summary = "Easygoing and curious.";
    const fields = deriveEditableProfile(answers, await outputFor(answers));
    expect(fields.personalitySummary).toBe("Easygoing and curious.");
  });

  it("falls back to the generated summary and a default clone name", async () => {
    const answers = completeAnswers();
    answers.personality.summary = "";
    answers.basic.displayName = "";
    const out = await outputFor(answers);
    const fields = deriveEditableProfile(answers, out);
    expect(fields.cloneName).toBe("My clone");
    expect(fields.personalitySummary).toBe(out.userFacingSummary);
  });
});

describe("sanitizeEditableProfile", () => {
  function validEdit(): EditableMirrorProfile {
    return {
      cloneName: "Alex",
      personalitySummary: "Friendly and curious.",
      interests: ["Music", "Travel"],
      socialStyle: "Warm and balanced.",
      lookingFor: "New friends.",
      boundaries: {
        neverShare: ["Home address"],
        requiresUserApproval: ["Meeting in person"],
        notes: "Derived from onboarding.",
      },
    };
  }

  it("accepts and trims a well-formed edit", () => {
    const raw = validEdit();
    raw.cloneName = "  Alex  ";
    raw.boundaries.notes = "  notes  ";
    const { value, issues } = sanitizeEditableProfile(raw);
    expect(issues).toEqual([]);
    expect(value.cloneName).toBe("Alex");
    expect(value.boundaries.notes).toBe("notes");
  });

  it("drops blank list entries", () => {
    const raw = validEdit();
    raw.interests = ["Music", "  ", "Travel"];
    raw.boundaries.neverShare = ["Address", ""];
    const { value } = sanitizeEditableProfile(raw);
    expect(value.interests).toEqual(["Music", "Travel"]);
    expect(value.boundaries.neverShare).toEqual(["Address"]);
  });

  it("reports an issue for every empty required field", () => {
    const { issues } = sanitizeEditableProfile({
      cloneName: "  ",
      personalitySummary: "",
      interests: [],
      socialStyle: "",
      lookingFor: "",
      boundaries: { neverShare: [], requiresUserApproval: [] },
    });
    expect(issues).toContain("Clone name can't be empty.");
    expect(issues).toContain("Personality summary can't be empty.");
    expect(issues).toContain("Social style can't be empty.");
    expect(issues).toContain("Looking-for preferences can't be empty.");
    expect(issues).toContain("Add at least one interest.");
    expect(issues.some((i) => i.includes("never share"))).toBe(true);
    expect(issues.some((i) => i.includes("requires your approval"))).toBe(true);
  });

  it("requires both boundary categories to stay non-empty", () => {
    const raw = validEdit();
    raw.boundaries.requiresUserApproval = [];
    const { issues } = sanitizeEditableProfile(raw);
    expect(issues.some((i) => i.includes("requires your approval"))).toBe(true);
  });

  it("omits notes when blank", () => {
    const raw = validEdit();
    raw.boundaries.notes = "   ";
    const { value } = sanitizeEditableProfile(raw);
    expect(value.boundaries.notes).toBeUndefined();
  });

  it("tolerates a non-object input", () => {
    const { issues } = sanitizeEditableProfile(null);
    expect(issues.length).toBeGreaterThan(0);
  });
});
