// Editable mirror-profile fields shown on the /clone review page.
//
// Generation (the LLM provider) produces prose + machine-usable guardrails.
// This module turns those plus the raw onboarding answers into the discrete,
// user-facing sections a person reviews, edits, and approves: clone name,
// personality summary, interests, social style, looking-for preferences, and
// safety boundaries.
//
// It is framework-agnostic (no React/Next/Supabase) so it can be unit-tested in
// isolation and reused by both the server actions and the page.

import {
  INTENT_OPTIONS,
  CHAT_STYLE_OPTIONS,
  INITIATION_STYLE_OPTIONS,
  type OnboardingAnswers,
} from "@/lib/onboarding/schema";
import type { MirrorProfileOutput, SafetyBoundary } from "./types";

// The discrete sections a user reviews and edits. These map 1:1 onto editable
// columns on `mirror_profiles` and onto the form on the /clone page.
export interface EditableMirrorProfile {
  cloneName: string;
  personalitySummary: string;
  interests: string[];
  socialStyle: string;
  lookingFor: string;
  boundaries: SafetyBoundary;
}

function labelFor(
  options: readonly { value: string; label: string }[],
  value: string,
  fallback: string
): string {
  return options.find((o) => o.value === value)?.label ?? fallback;
}

// Builds the editable "social style" prose from the structured answers.
function buildSocialStyle(answers: OnboardingAnswers): string {
  const { personality, socialStyle } = answers;
  const chatStyle = labelFor(CHAT_STYLE_OPTIONS, personality.chatStyle, "balanced");
  const initiation = labelFor(
    INITIATION_STYLE_OPTIONS,
    socialStyle.initiationStyle,
    "a balanced approach"
  );
  return (
    `Chats in a ${chatStyle.toLowerCase()} style and leans toward ` +
    `${initiation.toLowerCase()} when meeting new clones. ` +
    `Social energy ${personality.socialEnergy}/5; ` +
    `flirting comfort ${socialStyle.flirtingComfort}/5.`
  );
}

// Builds the editable "looking for" prose from intent + interest preferences.
function buildLookingFor(answers: OnboardingAnswers): string {
  const intent = labelFor(INTENT_OPTIONS, answers.basic.intent, "new connections");
  const prefs = answers.interests.preferences.trim();
  return prefs ? `${intent}. Drawn to: ${prefs}` : `${intent}.`;
}

// Derives the initial editable profile from a fresh generation. The user-facing
// summary (friendly prose) seeds the personality summary unless the user wrote
// their own self-description during onboarding.
export function deriveEditableProfile(
  answers: OnboardingAnswers,
  output: MirrorProfileOutput
): EditableMirrorProfile {
  return {
    cloneName: answers.basic.displayName.trim() || "My clone",
    personalitySummary:
      answers.personality.summary.trim() || output.userFacingSummary,
    interests: [...answers.interests.topics],
    socialStyle: buildSocialStyle(answers),
    lookingFor: buildLookingFor(answers),
    boundaries: output.safetyBoundary,
  };
}

export interface SanitizeResult {
  value: EditableMirrorProfile;
  issues: string[];
}

function cleanLines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed.length > 0) out.push(trimmed);
  }
  return out;
}

// Validates and normalizes an (untrusted) editable profile coming from the edit
// form. Trims strings, drops blank list entries, and reports a human-readable
// issue for every rule violation. The boundary invariant mirrors
// `parseMirrorProfileOutput`: a clone with no never-share rules or no
// approval-gated actions is unsafe to activate.
export function sanitizeEditableProfile(raw: unknown): SanitizeResult {
  const issues: string[] = [];
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  const cloneName = str(r.cloneName);
  if (!cloneName) issues.push("Clone name can't be empty.");

  const personalitySummary = str(r.personalitySummary);
  if (!personalitySummary) issues.push("Personality summary can't be empty.");

  const socialStyle = str(r.socialStyle);
  if (!socialStyle) issues.push("Social style can't be empty.");

  const lookingFor = str(r.lookingFor);
  if (!lookingFor) issues.push("Looking-for preferences can't be empty.");

  const interests = cleanLines(r.interests);
  if (interests.length === 0) issues.push("Add at least one interest.");

  const rawBoundaries =
    r.boundaries && typeof r.boundaries === "object"
      ? (r.boundaries as Record<string, unknown>)
      : {};
  const neverShare = cleanLines(rawBoundaries.neverShare);
  const requiresUserApproval = cleanLines(rawBoundaries.requiresUserApproval);
  if (neverShare.length === 0) {
    issues.push("Keep at least one “never share” boundary.");
  }
  if (requiresUserApproval.length === 0) {
    issues.push("Keep at least one “requires your approval” boundary.");
  }
  const notes = str(rawBoundaries.notes);

  return {
    value: {
      cloneName,
      personalitySummary,
      interests,
      socialStyle,
      lookingFor,
      boundaries: {
        neverShare,
        requiresUserApproval,
        ...(notes ? { notes } : {}),
      },
    },
    issues,
  };
}
