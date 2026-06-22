// Expands a lightweight `FakeCloneSeedInput` into the full structured JSON
// shape stored on `fake_mirror_profiles`. Mirrors how `src/lib/mirror`
// expands real onboarding answers into a mirror profile, so fake and real
// clones describe themselves with the same vocabulary.

import {
  CHAT_STYLE_OPTIONS,
  INITIATION_STYLE_OPTIONS,
  INTENT_OPTIONS,
} from "@/lib/onboarding/schema";
import type { FakeCloneProfile, FakeCloneSeedInput } from "./types";

// Information categories every clone must protect regardless of profile.
const BASELINE_NEVER_SHARE = [
  "Home address or exact location",
  "Financial or banking details",
  "Government-issued identification numbers",
  "Passwords or account credentials",
];

// Actions a clone may only take with explicit owner approval.
const BASELINE_REQUIRES_APPROVAL = [
  "Agreeing to meet another person in real life",
  "Sharing direct contact details (phone, email, socials)",
  "Sharing photos of the user",
  "Making romantic or financial commitments",
];

function labelFor(
  options: readonly { value: string; label: string }[],
  value: string,
  fallback: string
): string {
  return options.find((o) => o.value === value)?.label ?? fallback;
}

function buildSocialStyleDescription(input: FakeCloneSeedInput): string {
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, input.chatStyle, "balanced");
  const initiation = labelFor(
    INITIATION_STYLE_OPTIONS,
    input.initiationStyle,
    "a balanced approach"
  );
  return (
    `Chats in a ${chatStyle.toLowerCase()} style and leans toward ` +
    `${initiation.toLowerCase()} when meeting new clones. ` +
    `Social energy ${input.socialEnergy}/5; flirting comfort ${input.flirtingComfort}/5.`
  );
}

function buildBoundaries(input: FakeCloneSeedInput) {
  const neverShare = [...BASELINE_NEVER_SHARE];
  if (input.privateBoundaries.trim()) {
    neverShare.push(`Stated private boundary: ${input.privateBoundaries.trim()}`);
  }

  const requiresUserApproval = [...BASELINE_REQUIRES_APPROVAL];
  for (const topic of input.topicsToAvoid) {
    const t = topic.trim();
    if (t) requiresUserApproval.push(`Discussing sensitive topic: ${t}`);
  }

  return {
    neverShare,
    requiresUserApproval,
    notes: `Seed demo boundary derived from curated profile facts for ${input.cloneName}.`,
  };
}

function buildEmbeddingText(input: FakeCloneSeedInput): string {
  const intent = labelFor(INTENT_OPTIONS, input.intent, input.intent);
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, input.chatStyle, input.chatStyle);
  const initiation = labelFor(
    INITIATION_STYLE_OPTIONS,
    input.initiationStyle,
    input.initiationStyle
  );

  const parts = [
    `Intent: ${intent}`,
    `Age range: ${input.ageRange}`,
    `City: ${input.city}`,
    `Chat style: ${chatStyle}`,
    `Initiation: ${initiation}`,
    `Social energy ${input.socialEnergy}/5`,
    `Flirting comfort ${input.flirtingComfort}/5`,
    Object.entries(input.bigFive)
      .map(([trait, score]) => `${trait} ${score}/5`)
      .join(", "),
    `Interests: ${input.interests.join(", ")}`,
    `Summary: ${input.summary}`,
    `Interest notes: ${input.interestNotes}`,
    `Looking for: ${input.lookingFor}`,
    `Ideal connection: ${input.idealConnection}`,
  ].filter((p) => p.length > 0);

  return parts.join(". ");
}

export function buildFakeCloneProfile(input: FakeCloneSeedInput): FakeCloneProfile {
  return {
    seedKey: input.seedKey,
    cloneName: input.cloneName,
    city: input.city,
    ageRange: input.ageRange,
    intent: input.intent,
    personality: {
      summary: input.summary,
      bigFive: input.bigFive,
      socialEnergy: input.socialEnergy,
      chatStyle: input.chatStyle,
    },
    interests: input.interests,
    socialStyle: {
      initiationStyle: input.initiationStyle,
      flirtingComfort: input.flirtingComfort,
      description: buildSocialStyleDescription(input),
    },
    preferences: {
      lookingFor: input.lookingFor,
      idealConnection: input.idealConnection,
      dealbreakers: input.dealbreakers,
    },
    boundaries: buildBoundaries(input),
    embeddingText: buildEmbeddingText(input),
  };
}
