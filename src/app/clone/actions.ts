"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isComplete, normalizeAnswers } from "@/lib/onboarding/schema";
import {
  generateMirrorProfile,
  getMirrorProvider,
  MirrorProfileValidationError,
} from "@/lib/mirror";

export interface GenerateMirrorProfileResult {
  ok: boolean;
  error?: string;
}

// Generates the authenticated user's mirror profile from their completed
// onboarding answers and persists the result to mirror_profiles.
//
// Steps:
//   1. Require an authenticated user.
//   2. Load and normalize their onboarding responses (must be complete).
//   3. Run the LLM provider abstraction and validate the response.
//   4. Upsert the generated fields onto the user's single mirror profile.
export async function generateAndSaveMirrorProfile(): Promise<GenerateMirrorProfileResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data: row, error: loadError } = await supabase
    .from("onboarding_responses")
    .select("basic, personality, interests, social_style, boundaries")
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadError) return { ok: false, error: loadError.message };
  if (!row) {
    return { ok: false, error: "Complete the onboarding questionnaire first." };
  }

  // The DB stores sections per-column with snake_case keys; normalizeAnswers
  // expects the in-memory `socialStyle` shape.
  const answers = normalizeAnswers({
    basic: row.basic,
    personality: row.personality,
    interests: row.interests,
    socialStyle: row.social_style,
    boundaries: row.boundaries,
  });

  if (!isComplete(answers)) {
    return {
      ok: false,
      error: "Your onboarding answers are incomplete. Please finish onboarding first.",
    };
  }

  const provider = getMirrorProvider();
  let output;
  try {
    output = await generateMirrorProfile(answers, provider);
  } catch (err) {
    if (err instanceof MirrorProfileValidationError) {
      return {
        ok: false,
        error: `Generation produced an invalid profile: ${err.issues.join("; ")}`,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Mirror profile generation failed.",
    };
  }

  const { error: saveError } = await supabase.from("mirror_profiles").upsert(
    {
      user_id: user.id,
      personality_summary: answers.personality.summary || null,
      interests: answers.interests.topics,
      user_facing_summary: output.userFacingSummary,
      internal_policy: output.internalPolicy,
      safety_boundary: output.safetyBoundary,
      embedding_text: output.embeddingText,
      generation_provider: provider.name,
      generated_at: new Date().toISOString(),
      status: "active",
    },
    { onConflict: "user_id" }
  );

  if (saveError) return { ok: false, error: saveError.message };

  revalidatePath("/clone");
  return { ok: true };
}
