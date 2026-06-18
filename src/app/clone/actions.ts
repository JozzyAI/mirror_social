"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isComplete, normalizeAnswers } from "@/lib/onboarding/schema";
import {
  deriveEditableProfile,
  generateMirrorProfile,
  getMirrorProvider,
  MirrorProfileValidationError,
  sanitizeEditableProfile,
  type EditableMirrorProfile,
} from "@/lib/mirror";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

// Generates the authenticated user's mirror profile from their completed
// onboarding answers and persists the result to mirror_profiles.
//
// A freshly generated (or regenerated) clone always starts UNAPPROVED: status
// is 'building' and approved_by_user is false, so it is not active in the social
// pool until the user explicitly reviews and approves it.
export async function generateAndSaveMirrorProfile(): Promise<ActionResult> {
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

  const fields = deriveEditableProfile(answers, output);

  const { error: saveError } = await supabase.from("mirror_profiles").upsert(
    {
      user_id: user.id,
      clone_name: fields.cloneName,
      personality_summary: fields.personalitySummary,
      interests: fields.interests,
      social_style: fields.socialStyle,
      looking_for: fields.lookingFor,
      safety_boundary: fields.boundaries,
      user_facing_summary: output.userFacingSummary,
      internal_policy: output.internalPolicy,
      embedding_text: output.embeddingText,
      generation_provider: provider.name,
      generated_at: new Date().toISOString(),
      // Regenerating replaces the profile, so prior approval no longer applies.
      status: "building",
      approved_by_user: false,
      approved_at: null,
    },
    { onConflict: "user_id" }
  );

  if (saveError) return { ok: false, error: saveError.message };

  revalidatePath("/clone");
  return { ok: true };
}

// Persists user edits to the visible profile sections and boundaries.
//
// Any edit re-opens approval: the clone reverts to 'building' / unapproved so an
// approved clone always reflects exactly what the user last signed off on.
export async function updateMirrorProfile(
  input: EditableMirrorProfile
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { value, issues } = sanitizeEditableProfile(input);
  if (issues.length > 0) {
    return { ok: false, error: issues.join(" ") };
  }

  const { data: existing, error: loadError } = await supabase
    .from("mirror_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (loadError) return { ok: false, error: loadError.message };
  if (!existing) {
    return { ok: false, error: "Generate your clone before editing it." };
  }

  const { error: saveError } = await supabase
    .from("mirror_profiles")
    .update({
      clone_name: value.cloneName,
      personality_summary: value.personalitySummary,
      interests: value.interests,
      social_style: value.socialStyle,
      looking_for: value.lookingFor,
      safety_boundary: value.boundaries,
      status: "building",
      approved_by_user: false,
      approved_at: null,
    })
    .eq("user_id", user.id);

  if (saveError) return { ok: false, error: saveError.message };

  revalidatePath("/clone");
  return { ok: true };
}

// Explicit approval gate. Marks the clone approved and activates it in the
// social pool. This is the only path that sets approved_by_user to true.
export async function approveMirrorProfile(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data: existing, error: loadError } = await supabase
    .from("mirror_profiles")
    .select("id, user_facing_summary")
    .eq("user_id", user.id)
    .maybeSingle();
  if (loadError) return { ok: false, error: loadError.message };
  if (!existing?.user_facing_summary) {
    return { ok: false, error: "Generate your clone before approving it." };
  }

  const { error: saveError } = await supabase
    .from("mirror_profiles")
    .update({
      approved_by_user: true,
      approved_at: new Date().toISOString(),
      status: "active",
    })
    .eq("user_id", user.id);

  if (saveError) return { ok: false, error: saveError.message };

  revalidatePath("/clone");
  return { ok: true };
}
