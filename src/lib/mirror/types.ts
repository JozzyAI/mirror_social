// Core types for mirror-profile generation.
//
// A "mirror profile" is the AI clone derived from a user's onboarding answers.
// Generation turns the structured questionnaire (the input) into four distinct
// outputs:
//   - userFacingSummary: friendly prose shown to the user about their clone.
//   - internalPolicy: private instructions that steer how the clone behaves.
//   - safetyBoundary: machine-usable guardrails (never-share / needs-approval).
//   - embeddingText: a flat text blob suitable for producing a vector embedding
//     used downstream for matching.
//
// This module is framework-agnostic (no React, Next.js, or Supabase) so it can
// be unit-tested in isolation and reused by both server actions and provider
// implementations.

import type { OnboardingAnswers } from "@/lib/onboarding/schema";

// The input to generation is the normalized onboarding questionnaire.
export type MirrorProfileInput = OnboardingAnswers;

// Guardrails the clone must respect when talking to other clones or users.
//   - neverShare: categories of information the clone must never reveal.
//   - requiresUserApproval: actions/topics the clone may only proceed with
//     after the human owner explicitly approves.
export interface SafetyBoundary {
  neverShare: string[];
  requiresUserApproval: string[];
  // Optional free-form guidance summarizing the user's stated boundaries.
  notes?: string;
}

// The fully-validated result of a generation call.
export interface MirrorProfileOutput {
  userFacingSummary: string;
  internalPolicy: string;
  safetyBoundary: SafetyBoundary;
  embeddingText: string;
}
