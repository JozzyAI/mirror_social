"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  isComplete,
  normalizeAnswers,
  STEP_COUNT,
  type OnboardingAnswers,
} from "@/lib/onboarding/schema";

export interface SaveResult {
  ok: boolean;
  error?: string;
}

// Maps the in-memory answer object onto the per-section JSONB columns.
function toRow(userId: string, answers: OnboardingAnswers) {
  return {
    user_id: userId,
    basic: answers.basic,
    personality: answers.personality,
    interests: answers.interests,
    social_style: answers.socialStyle,
    boundaries: answers.boundaries,
  };
}

// Persists progress without requiring a complete questionnaire so users can
// resume later. Never sets completed_at.
export async function saveOnboardingDraft(
  rawAnswers: OnboardingAnswers,
  currentStep: number
): Promise<SaveResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const answers = normalizeAnswers(rawAnswers);
  const step = Number.isInteger(currentStep)
    ? Math.min(Math.max(currentStep, 0), STEP_COUNT - 1)
    : 0;

  const { error } = await supabase
    .from("onboarding_responses")
    .upsert(
      { ...toRow(user.id, answers), current_step: step },
      { onConflict: "user_id" }
    );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/onboarding");
  return { ok: true };
}

// Validates all required fields server-side, then stores the completed
// questionnaire and advances the user to clone setup.
export async function submitOnboarding(
  rawAnswers: OnboardingAnswers
): Promise<SaveResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const answers = normalizeAnswers(rawAnswers);
  if (!isComplete(answers)) {
    return { ok: false, error: "Please complete all required fields before submitting." };
  }

  const { error } = await supabase.from("onboarding_responses").upsert(
    {
      ...toRow(user.id, answers),
      current_step: STEP_COUNT - 1,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  redirect("/clone");
}
