import { createClient } from "@/lib/supabase/server";
import type { SafetyBoundary } from "@/lib/mirror";
import { isComplete, normalizeAnswers } from "@/lib/onboarding/schema";
import CloneProfileManager, {
  type CloneProfileView,
} from "./CloneProfileManager";
import styles from "./clone.module.css";

// Review page for the user's generated mirror clone. Users review every visible
// section, edit them, regenerate from onboarding answers, and explicitly approve
// the clone before it becomes active in the social pool.
export default async function ClonePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: row } = user
    ? await supabase
        .from("mirror_profiles")
        .select(
          "clone_name, personality_summary, interests, social_style, looking_for, safety_boundary, user_facing_summary, approved_by_user, approved_at, generation_provider, generated_at"
        )
        .eq("user_id", user.id)
        .maybeSingle()
    : { data: null };

  // A clone exists only once it's been generated (user_facing_summary is set).
  const profile: CloneProfileView | null = row?.user_facing_summary
    ? {
        cloneName: row.clone_name ?? "My clone",
        personalitySummary:
          row.personality_summary ?? row.user_facing_summary,
        interests: (row.interests as string[] | null) ?? [],
        socialStyle: row.social_style ?? "",
        lookingFor: row.looking_for ?? "",
        boundaries: normalizeBoundary(row.safety_boundary),
        approvedByUser: row.approved_by_user === true,
        approvedAt: row.approved_at ?? null,
        generationProvider: row.generation_provider ?? null,
        generatedAt: row.generated_at ?? null,
      }
    : null;

  // Whether onboarding is complete, which gates (re)generation.
  const canGenerate = user ? await onboardingComplete(supabase, user.id) : false;

  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Clone Profile</h1>
      <p className={styles.subtitle}>
        Review your AI clone, edit any section, regenerate it from your
        onboarding answers, and approve it to join the social pool.
      </p>
      <CloneProfileManager profile={profile} canGenerate={canGenerate} />
    </main>
  );
}

// Coerces the persisted JSONB safety boundary into a fully-shaped object so the
// UI never has to guard against missing arrays.
function normalizeBoundary(raw: unknown): SafetyBoundary {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const arr = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  const notes = typeof r.notes === "string" && r.notes.trim() ? r.notes : undefined;
  return {
    neverShare: arr(r.neverShare),
    requiresUserApproval: arr(r.requiresUserApproval),
    ...(notes ? { notes } : {}),
  };
}

async function onboardingComplete(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("onboarding_responses")
    .select("basic, personality, interests, social_style, boundaries")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return false;
  return isComplete(
    normalizeAnswers({
      basic: data.basic,
      personality: data.personality,
      interests: data.interests,
      socialStyle: data.social_style,
      boundaries: data.boundaries,
    })
  );
}
