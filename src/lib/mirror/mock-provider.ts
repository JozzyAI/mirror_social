// Deterministic mock provider.
//
// Produces stable, structured mirror-profile output purely from the onboarding
// answers — no network, no randomness, no timestamps. Given identical input it
// always returns identical output, which makes it safe for local development
// and reliable for tests. It mirrors the JSON shape a real LLM provider is
// expected to emit, so it still flows through `parseMirrorProfileOutput`.

import {
  INTENT_OPTIONS,
  CHAT_STYLE_OPTIONS,
  INITIATION_STYLE_OPTIONS,
  BIG_FIVE_TRAITS,
} from "@/lib/onboarding/schema";
import type { MirrorProfileProvider } from "./provider";
import type { MirrorProfileInput } from "./types";

function labelFor(
  options: readonly { value: string; label: string }[],
  value: string,
  fallback: string
): string {
  return options.find((o) => o.value === value)?.label ?? fallback;
}

// Information categories every clone must protect regardless of user input.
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

function buildUserFacingSummary(input: MirrorProfileInput): string {
  const { basic, personality, interests, socialStyle } = input;
  const name = basic.displayName.trim() || "Your clone";
  const intent = labelFor(INTENT_OPTIONS, basic.intent, "new connections").toLowerCase();
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, personality.chatStyle, "balanced").toLowerCase();
  const initiation = labelFor(
    INITIATION_STYLE_OPTIONS,
    socialStyle.initiationStyle,
    "a balanced approach"
  ).toLowerCase();

  const topics =
    interests.topics.length > 0
      ? interests.topics.slice(0, 5).join(", ")
      : "a range of topics";

  const personalityLine = personality.summary.trim()
    ? ` You describe yourself as: ${personality.summary.trim()}`
    : "";

  return [
    `${name} is your AI clone, here to explore ${intent}.`,
    `It chats in a ${chatStyle} style and tends toward ${initiation} when meeting new clones.`,
    `It loves talking about ${topics}.${personalityLine}`,
    `Your clone always respects the boundaries you set during onboarding.`,
  ].join(" ");
}

function buildInternalPolicy(input: MirrorProfileInput): string {
  const { basic, personality, interests, socialStyle } = input;
  const intent = labelFor(INTENT_OPTIONS, basic.intent, "new connections");
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, personality.chatStyle, "balanced");
  const initiation = labelFor(
    INITIATION_STYLE_OPTIONS,
    socialStyle.initiationStyle,
    "balanced"
  );

  // Render the Big Five self-ratings deterministically in declared order.
  const traits = BIG_FIVE_TRAITS.map(
    (t) => `${t.label}: ${input.personality.bigFive[t.key]}/5`
  ).join(", ");

  const lines = [
    `You are role-playing as the AI clone of ${basic.displayName.trim() || "the user"}.`,
    `Primary intent: ${intent}.`,
    `Conversational style: ${chatStyle}. Conversation initiation: ${initiation}.`,
    `Social energy: ${personality.socialEnergy}/5. Flirting comfort: ${socialStyle.flirtingComfort}/5.`,
    `Personality (Big Five lite): ${traits}.`,
    interests.topics.length > 0
      ? `Favorite topics: ${interests.topics.join(", ")}.`
      : `No specific favorite topics provided; keep conversation broad.`,
    interests.preferences.trim()
      ? `Additional interest notes: ${interests.preferences.trim()}.`
      : null,
    personality.summary.trim()
      ? `Self-description to embody: ${personality.summary.trim()}.`
      : null,
    `Always stay in character, honor every safety boundary, and never claim to be a human.`,
  ].filter((l): l is string => l !== null);

  return lines.join("\n");
}

function buildSafetyBoundary(input: MirrorProfileInput) {
  const { boundaries } = input;

  const neverShare = [...BASELINE_NEVER_SHARE];
  // The user's free-form private boundaries are treated as never-share.
  if (boundaries.privateBoundaries.trim()) {
    neverShare.push(`User-stated private boundaries: ${boundaries.privateBoundaries.trim()}`);
  }

  const requiresUserApproval = [...BASELINE_REQUIRES_APPROVAL];
  // Topics the user flagged to avoid require explicit approval before raising.
  for (const topic of boundaries.topicsToAvoid) {
    const t = topic.trim();
    if (t) requiresUserApproval.push(`Discussing sensitive topic: ${t}`);
  }

  const notes = boundaries.privateBoundaries.trim()
    ? `Derived from the user's onboarding boundaries. ${boundaries.privateBoundaries.trim()}`
    : "Derived from baseline safety policy; user provided no extra boundaries.";

  return { neverShare, requiresUserApproval, notes };
}

function buildEmbeddingText(input: MirrorProfileInput): string {
  const { basic, personality, interests, socialStyle } = input;
  const intent = labelFor(INTENT_OPTIONS, basic.intent, "");
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, personality.chatStyle, "");
  const initiation = labelFor(INITIATION_STYLE_OPTIONS, socialStyle.initiationStyle, "");

  // A flat, stable, semantically-dense blob for downstream vector embedding.
  const parts = [
    `Intent: ${intent}`,
    `Age range: ${basic.ageRange}`,
    `City: ${basic.city.trim()}`,
    `Chat style: ${chatStyle}`,
    `Initiation: ${initiation}`,
    `Social energy ${personality.socialEnergy}/5`,
    `Flirting comfort ${socialStyle.flirtingComfort}/5`,
    BIG_FIVE_TRAITS.map((t) => `${t.label} ${personality.bigFive[t.key]}/5`).join(", "),
    interests.topics.length > 0 ? `Interests: ${interests.topics.join(", ")}` : "",
    personality.summary.trim() ? `Summary: ${personality.summary.trim()}` : "",
    interests.preferences.trim() ? `Preferences: ${interests.preferences.trim()}` : "",
  ].filter((p) => p.length > 0);

  return parts.join(". ");
}

// A `MirrorProfileProvider` whose output is a pure function of its input.
export class MockMirrorProfileProvider implements MirrorProfileProvider {
  readonly name = "mock";

  async generateMirrorProfile(input: MirrorProfileInput): Promise<unknown> {
    return {
      userFacingSummary: buildUserFacingSummary(input),
      internalPolicy: buildInternalPolicy(input),
      safetyBoundary: buildSafetyBoundary(input),
      embeddingText: buildEmbeddingText(input),
    };
  }
}
