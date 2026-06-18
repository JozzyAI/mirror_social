import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  createEmptyAnswers,
  normalizeAnswers,
  type OnboardingAnswers,
} from "@/lib/onboarding/schema";
import OnboardingFlow from "./OnboardingFlow";

export const metadata = {
  title: "Onboarding · Mirror Social",
};

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Middleware already guards this route, but guard again for safety.
  if (!user) redirect("/login");

  const { data: row } = await supabase
    .from("onboarding_responses")
    .select(
      "basic, personality, interests, social_style, boundaries, current_step, completed_at"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  let initialAnswers: OnboardingAnswers = createEmptyAnswers();
  let initialStep = 0;
  let initiallyCompleted = false;

  if (row) {
    initialAnswers = normalizeAnswers({
      basic: row.basic,
      personality: row.personality,
      interests: row.interests,
      socialStyle: row.social_style,
      boundaries: row.boundaries,
    });
    initialStep = typeof row.current_step === "number" ? row.current_step : 0;
    initiallyCompleted = Boolean(row.completed_at);
  }

  return (
    <OnboardingFlow
      initialAnswers={initialAnswers}
      initialStep={initialStep}
      initiallyCompleted={initiallyCompleted}
    />
  );
}
