// Shared onboarding questionnaire schema.
//
// This module is imported by both the client flow component and the server
// actions, so it must stay framework-agnostic (no React, no Supabase). It
// defines the structured answer shape persisted for clone generation, the
// option lists that drive the UI, default values, and the validation rules
// that gate step navigation and final submission.

export const INTENT_OPTIONS = [
  { value: "friendship", label: "Make new friends" },
  { value: "dating", label: "Dating / romance" },
  { value: "networking", label: "Professional networking" },
  { value: "casual", label: "Casual conversation" },
] as const;

export const AGE_RANGE_OPTIONS = [
  { value: "18-24", label: "18–24" },
  { value: "25-34", label: "25–34" },
  { value: "35-44", label: "35–44" },
  { value: "45-54", label: "45–54" },
  { value: "55+", label: "55+" },
] as const;

export const CHAT_STYLE_OPTIONS = [
  { value: "playful", label: "Playful & witty" },
  { value: "deep", label: "Deep & reflective" },
  { value: "concise", label: "Concise & to the point" },
  { value: "warm", label: "Warm & supportive" },
  { value: "curious", label: "Curious & inquisitive" },
] as const;

export const INITIATION_STYLE_OPTIONS = [
  { value: "initiator", label: "I usually start conversations" },
  { value: "responder", label: "I prefer to respond when approached" },
  { value: "balanced", label: "A mix of both" },
] as const;

// Suggested interests; users may also add their own free-form topics.
export const INTEREST_OPTIONS = [
  "Music",
  "Travel",
  "Gaming",
  "Fitness",
  "Cooking",
  "Movies & TV",
  "Reading",
  "Art & Design",
  "Technology",
  "Sports",
  "Photography",
  "Outdoors & Nature",
  "Food & Dining",
  "Science",
  "Fashion",
  "Pets & Animals",
] as const;

// The five Big Five (lite) traits captured as 1–5 self-ratings.
export const BIG_FIVE_TRAITS = [
  {
    key: "openness",
    label: "Openness",
    hint: "Curious and open to new experiences vs. practical and routine-oriented",
  },
  {
    key: "conscientiousness",
    label: "Conscientiousness",
    hint: "Organized and dependable vs. spontaneous and flexible",
  },
  {
    key: "extraversion",
    label: "Extraversion",
    hint: "Outgoing and energetic vs. reserved and reflective",
  },
  {
    key: "agreeableness",
    label: "Agreeableness",
    hint: "Compassionate and cooperative vs. direct and competitive",
  },
  {
    key: "neuroticism",
    label: "Emotional sensitivity",
    hint: "Sensitive and easily stressed vs. calm and even-keeled",
  },
] as const;

export type BigFiveKey = (typeof BIG_FIVE_TRAITS)[number]["key"];

export interface OnboardingAnswers {
  basic: {
    displayName: string;
    ageRange: string;
    city: string;
    intent: string;
  };
  personality: {
    summary: string;
    bigFive: Record<BigFiveKey, number>;
    socialEnergy: number; // 1 (very introverted) – 5 (very extroverted)
    chatStyle: string;
  };
  interests: {
    topics: string[];
    preferences: string;
  };
  socialStyle: {
    flirtingComfort: number; // 1 (not comfortable) – 5 (very comfortable)
    initiationStyle: string;
  };
  boundaries: {
    privateBoundaries: string;
    topicsToAvoid: string[];
    privacyAcknowledged: boolean;
  };
}

// Section keys correspond 1:1 with the persisted JSONB columns and the steps.
export const STEP_SECTIONS = [
  "basic",
  "personality",
  "interests",
  "socialStyle",
  "boundaries",
] as const;

export type StepSection = (typeof STEP_SECTIONS)[number];

export const STEP_META: { section: StepSection; title: string; description: string }[] = [
  {
    section: "basic",
    title: "Basic intent",
    description: "Tell us who you are and what you're looking for.",
  },
  {
    section: "personality",
    title: "Personality",
    description: "Help us understand how you tick.",
  },
  {
    section: "interests",
    title: "Interests",
    description: "Pick what you love talking about.",
  },
  {
    section: "socialStyle",
    title: "Social style",
    description: "How do you like to connect with others?",
  },
  {
    section: "boundaries",
    title: "Boundaries",
    description: "Set the limits your clone should always respect.",
  },
];

export const STEP_COUNT = STEP_META.length;

export function createEmptyAnswers(): OnboardingAnswers {
  return {
    basic: { displayName: "", ageRange: "", city: "", intent: "" },
    personality: {
      summary: "",
      bigFive: {
        openness: 3,
        conscientiousness: 3,
        extraversion: 3,
        agreeableness: 3,
        neuroticism: 3,
      },
      socialEnergy: 3,
      chatStyle: "",
    },
    interests: { topics: [], preferences: "" },
    socialStyle: { flirtingComfort: 3, initiationStyle: "" },
    boundaries: { privateBoundaries: "", topicsToAvoid: [], privacyAcknowledged: false },
  };
}

// Deep-merges a (possibly partial / untrusted) persisted record onto defaults so
// older or incomplete rows always hydrate into a fully-shaped answer object.
export function normalizeAnswers(raw: unknown): OnboardingAnswers {
  const base = createEmptyAnswers();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;

  const basic = (r.basic ?? {}) as Record<string, unknown>;
  const personality = (r.personality ?? {}) as Record<string, unknown>;
  const bigFive = (personality.bigFive ?? {}) as Record<string, unknown>;
  const interests = (r.interests ?? {}) as Record<string, unknown>;
  const socialStyle = (r.socialStyle ?? {}) as Record<string, unknown>;
  const boundaries = (r.boundaries ?? {}) as Record<string, unknown>;

  const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  const strArr = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  return {
    basic: {
      displayName: str(basic.displayName),
      ageRange: str(basic.ageRange),
      city: str(basic.city),
      intent: str(basic.intent),
    },
    personality: {
      summary: str(personality.summary),
      bigFive: {
        openness: num(bigFive.openness, 3),
        conscientiousness: num(bigFive.conscientiousness, 3),
        extraversion: num(bigFive.extraversion, 3),
        agreeableness: num(bigFive.agreeableness, 3),
        neuroticism: num(bigFive.neuroticism, 3),
      },
      socialEnergy: num(personality.socialEnergy, 3),
      chatStyle: str(personality.chatStyle),
    },
    interests: {
      topics: strArr(interests.topics),
      preferences: str(interests.preferences),
    },
    socialStyle: {
      flirtingComfort: num(socialStyle.flirtingComfort, 3),
      initiationStyle: str(socialStyle.initiationStyle),
    },
    boundaries: {
      privateBoundaries: str(boundaries.privateBoundaries),
      topicsToAvoid: strArr(boundaries.topicsToAvoid),
      privacyAcknowledged: boundaries.privacyAcknowledged === true,
    },
  };
}

export type StepErrors = Record<string, string>;

const INTENT_VALUES = INTENT_OPTIONS.map((o) => o.value) as string[];
const AGE_RANGE_VALUES = AGE_RANGE_OPTIONS.map((o) => o.value) as string[];
const CHAT_STYLE_VALUES = CHAT_STYLE_OPTIONS.map((o) => o.value) as string[];
const INITIATION_VALUES = INITIATION_STYLE_OPTIONS.map((o) => o.value) as string[];

// Validates a single step. Returns a map of field -> message; empty means valid.
export function validateStep(step: number, answers: OnboardingAnswers): StepErrors {
  const errors: StepErrors = {};

  switch (STEP_SECTIONS[step]) {
    case "basic": {
      const { displayName, ageRange, city, intent } = answers.basic;
      if (!displayName.trim()) errors.displayName = "Please enter a nickname or display name.";
      if (!AGE_RANGE_VALUES.includes(ageRange)) errors.ageRange = "Please select your age range.";
      if (!city.trim()) errors.city = "Please enter your city.";
      if (!INTENT_VALUES.includes(intent)) errors.intent = "Please choose what you're looking for.";
      break;
    }
    case "personality": {
      if (!CHAT_STYLE_VALUES.includes(answers.personality.chatStyle)) {
        errors.chatStyle = "Please pick a chat style.";
      }
      break;
    }
    case "interests": {
      if (answers.interests.topics.length === 0) {
        errors.topics = "Please select at least one interest.";
      }
      break;
    }
    case "socialStyle": {
      if (!INITIATION_VALUES.includes(answers.socialStyle.initiationStyle)) {
        errors.initiationStyle = "Please choose how you like to start conversations.";
      }
      break;
    }
    case "boundaries": {
      if (!answers.boundaries.privacyAcknowledged) {
        errors.privacyAcknowledged =
          "Please acknowledge how your boundaries will be used.";
      }
      break;
    }
  }

  return errors;
}

// True only when every step passes validation — gates final submission.
export function isComplete(answers: OnboardingAnswers): boolean {
  for (let step = 0; step < STEP_COUNT; step += 1) {
    if (Object.keys(validateStep(step, answers)).length > 0) return false;
  }
  return true;
}

// First step index that fails validation, or STEP_COUNT if all pass.
export function firstInvalidStep(answers: OnboardingAnswers): number {
  for (let step = 0; step < STEP_COUNT; step += 1) {
    if (Object.keys(validateStep(step, answers)).length > 0) return step;
  }
  return STEP_COUNT;
}
