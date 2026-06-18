"use client";

import { useState } from "react";
import {
  AGE_RANGE_OPTIONS,
  BIG_FIVE_TRAITS,
  CHAT_STYLE_OPTIONS,
  INITIATION_STYLE_OPTIONS,
  INTENT_OPTIONS,
  INTEREST_OPTIONS,
  STEP_COUNT,
  STEP_META,
  STEP_SECTIONS,
  type BigFiveKey,
  type OnboardingAnswers,
  type StepErrors,
  firstInvalidStep,
  validateStep,
} from "@/lib/onboarding/schema";
import { saveOnboardingDraft, submitOnboarding } from "./actions";
import styles from "./onboarding.module.css";

interface Props {
  initialAnswers: OnboardingAnswers;
  initialStep: number;
  initiallyCompleted: boolean;
}

export default function OnboardingFlow({
  initialAnswers,
  initialStep,
  initiallyCompleted,
}: Props) {
  const [answers, setAnswers] = useState<OnboardingAnswers>(initialAnswers);
  const [step, setStep] = useState(
    Math.min(Math.max(initialStep, 0), STEP_COUNT - 1)
  );
  const [errors, setErrors] = useState<StepErrors>({});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [customInterest, setCustomInterest] = useState("");
  const [customAvoid, setCustomAvoid] = useState("");

  const section = STEP_SECTIONS[step];
  const meta = STEP_META[step];
  const isLastStep = step === STEP_COUNT - 1;

  function update<K extends keyof OnboardingAnswers>(
    key: K,
    patch: Partial<OnboardingAnswers[K]>
  ) {
    setAnswers((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function updateBigFive(key: BigFiveKey, value: number) {
    setAnswers((prev) => ({
      ...prev,
      personality: {
        ...prev.personality,
        bigFive: { ...prev.personality.bigFive, [key]: value },
      },
    }));
  }

  function toggleTopic(topic: string) {
    setAnswers((prev) => {
      const has = prev.interests.topics.includes(topic);
      return {
        ...prev,
        interests: {
          ...prev.interests,
          topics: has
            ? prev.interests.topics.filter((t) => t !== topic)
            : [...prev.interests.topics, topic],
        },
      };
    });
  }

  function addCustomInterest() {
    const value = customInterest.trim();
    if (!value) return;
    if (!answers.interests.topics.includes(value)) toggleTopic(value);
    setCustomInterest("");
  }

  function addTopicToAvoid() {
    const value = customAvoid.trim();
    if (!value) return;
    if (!answers.boundaries.topicsToAvoid.includes(value)) {
      update("boundaries", {
        topicsToAvoid: [...answers.boundaries.topicsToAvoid, value],
      });
    }
    setCustomAvoid("");
  }

  function removeTopicToAvoid(value: string) {
    update("boundaries", {
      topicsToAvoid: answers.boundaries.topicsToAvoid.filter((t) => t !== value),
    });
  }

  async function persist(targetStep: number) {
    setSaving(true);
    setStatus("");
    const res = await saveOnboardingDraft(answers, targetStep);
    setSaving(false);
    setStatus(res.ok ? "Progress saved" : res.error ?? "Could not save progress");
  }

  async function goNext() {
    const stepErrors = validateStep(step, answers);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    const target = Math.min(step + 1, STEP_COUNT - 1);
    await persist(target);
    setStep(target);
  }

  async function goBack() {
    setErrors({});
    const target = Math.max(step - 1, 0);
    await persist(target);
    setStep(target);
  }

  async function jumpTo(target: number) {
    if (target === step) return;
    setErrors({});
    await persist(target);
    setStep(target);
  }

  async function handleSubmit() {
    const invalid = firstInvalidStep(answers);
    if (invalid < STEP_COUNT) {
      setStep(invalid);
      setErrors(validateStep(invalid, answers));
      setSubmitError("Please complete all required fields before submitting.");
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    // On success the action redirects, so this component unmounts.
    const res = await submitOnboarding(answers);
    if (res && !res.ok) {
      setSubmitting(false);
      setSubmitError(res.error ?? "Something went wrong. Please try again.");
    }
  }

  const busy = saving || submitting;
  const progress = Math.round(((step + 1) / STEP_COUNT) * 100);

  return (
    <main className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Set up your Mirror</h1>
        <p className={styles.description}>
          Answer a few questions so we can build a clone that sounds like you.
        </p>
      </div>

      {initiallyCompleted && (
        <p className={styles.banner}>
          You&apos;ve already completed onboarding. Review or update any answer,
          then save your changes.
        </p>
      )}

      <div className={styles.progressMeta}>
        <span>
          Step {step + 1} of {STEP_COUNT}
        </span>
        <span aria-live="polite" className={styles.status}>
          {saving ? "Saving…" : status}
        </span>
      </div>
      <div
        className={styles.progressBar}
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.progressFill} style={{ width: `${progress}%` }} />
      </div>

      <nav className={styles.stepper} aria-label="Onboarding steps">
        {STEP_META.map((m, i) => (
          <button
            key={m.section}
            type="button"
            className={[
              styles.stepTab,
              i === step ? styles.stepTabActive : "",
              i < step ? styles.stepTabDone : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => jumpTo(i)}
            disabled={busy}
            aria-current={i === step ? "step" : undefined}
          >
            {i + 1}. {m.title}
          </button>
        ))}
      </nav>

      <section className={styles.card} aria-labelledby="step-title">
        <h2 id="step-title" className={styles.stepTitle}>
          {meta.title}
        </h2>
        <p className={styles.stepDescription}>{meta.description}</p>

        {section === "basic" && (
          <BasicStep answers={answers} errors={errors} update={update} />
        )}
        {section === "personality" && (
          <PersonalityStep
            answers={answers}
            errors={errors}
            update={update}
            updateBigFive={updateBigFive}
          />
        )}
        {section === "interests" && (
          <InterestsStep
            answers={answers}
            errors={errors}
            update={update}
            toggleTopic={toggleTopic}
            customInterest={customInterest}
            setCustomInterest={setCustomInterest}
            addCustomInterest={addCustomInterest}
          />
        )}
        {section === "socialStyle" && (
          <SocialStyleStep answers={answers} errors={errors} update={update} />
        )}
        {section === "boundaries" && (
          <BoundariesStep
            answers={answers}
            errors={errors}
            update={update}
            customAvoid={customAvoid}
            setCustomAvoid={setCustomAvoid}
            addTopicToAvoid={addTopicToAvoid}
            removeTopicToAvoid={removeTopicToAvoid}
          />
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={goBack}
            disabled={step === 0 || busy}
          >
            Back
          </button>
          {isLastStep ? (
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              onClick={handleSubmit}
              disabled={busy}
            >
              {submitting
                ? "Submitting…"
                : initiallyCompleted
                  ? "Save changes"
                  : "Finish"}
            </button>
          ) : (
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              onClick={goNext}
              disabled={busy}
            >
              Next
            </button>
          )}
        </div>
        {submitError && (
          <p role="alert" className={styles.submitError}>
            {submitError}
          </p>
        )}
      </section>
    </main>
  );
}

type UpdateFn = <K extends keyof OnboardingAnswers>(
  key: K,
  patch: Partial<OnboardingAnswers[K]>
) => void;

interface StepProps {
  answers: OnboardingAnswers;
  errors: StepErrors;
  update: UpdateFn;
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
        {required && <span className={styles.required}>*</span>}
      </label>
      {hint && <span className={styles.hint}>{hint}</span>}
      {children}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

function Scale({
  label,
  hint,
  value,
  lowLabel,
  highLabel,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  lowLabel: string;
  highLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <div className={styles.scale}>
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
        />
        <span className={styles.scaleValue}>{value}</span>
      </div>
      <div className={styles.scaleLabels}>
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </div>
    </Field>
  );
}

function BasicStep({ answers, errors, update }: StepProps) {
  const { basic } = answers;
  return (
    <>
      <Field
        label="Nickname or display name"
        htmlFor="displayName"
        required
        error={errors.displayName}
      >
        <input
          id="displayName"
          className={styles.input}
          type="text"
          value={basic.displayName}
          maxLength={50}
          onChange={(e) => update("basic", { displayName: e.target.value })}
          placeholder="What should people call you?"
        />
      </Field>

      <Field label="Age range" htmlFor="ageRange" required error={errors.ageRange}>
        <select
          id="ageRange"
          className={styles.select}
          value={basic.ageRange}
          onChange={(e) => update("basic", { ageRange: e.target.value })}
        >
          <option value="">Select…</option>
          {AGE_RANGE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="City" htmlFor="city" required error={errors.city}>
        <input
          id="city"
          className={styles.input}
          type="text"
          value={basic.city}
          maxLength={100}
          onChange={(e) => update("basic", { city: e.target.value })}
          placeholder="Where are you based?"
        />
      </Field>

      <Field label="What are you looking for?" required error={errors.intent}>
        <div className={styles.options}>
          {INTENT_OPTIONS.map((o) => (
            <label
              key={o.value}
              className={`${styles.option} ${
                basic.intent === o.value ? styles.optionSelected : ""
              }`}
            >
              <input
                type="radio"
                name="intent"
                value={o.value}
                checked={basic.intent === o.value}
                onChange={() => update("basic", { intent: o.value })}
              />
              {o.label}
            </label>
          ))}
        </div>
      </Field>
    </>
  );
}

function PersonalityStep({
  answers,
  errors,
  update,
  updateBigFive,
}: StepProps & { updateBigFive: (key: BigFiveKey, value: number) => void }) {
  const { personality } = answers;
  return (
    <>
      <Field
        label="Describe your personality"
        htmlFor="summary"
        hint="A sentence or two in your own words (optional)."
      >
        <textarea
          id="summary"
          className={styles.textarea}
          value={personality.summary}
          maxLength={600}
          onChange={(e) => update("personality", { summary: e.target.value })}
          placeholder="e.g. Easy-going optimist who loves a good debate…"
        />
      </Field>

      {BIG_FIVE_TRAITS.map((trait) => (
        <Scale
          key={trait.key}
          label={trait.label}
          hint={trait.hint}
          value={personality.bigFive[trait.key]}
          lowLabel="Low"
          highLabel="High"
          onChange={(v) => updateBigFive(trait.key, v)}
        />
      ))}

      <Scale
        label="Social energy"
        hint="How energized are you by social interaction?"
        value={personality.socialEnergy}
        lowLabel="Introverted"
        highLabel="Extroverted"
        onChange={(v) => update("personality", { socialEnergy: v })}
      />

      <Field
        label="Chat style"
        htmlFor="chatStyle"
        required
        error={errors.chatStyle}
      >
        <select
          id="chatStyle"
          className={styles.select}
          value={personality.chatStyle}
          onChange={(e) => update("personality", { chatStyle: e.target.value })}
        >
          <option value="">Select…</option>
          {CHAT_STYLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}

function InterestsStep({
  answers,
  errors,
  update,
  toggleTopic,
  customInterest,
  setCustomInterest,
  addCustomInterest,
}: StepProps & {
  toggleTopic: (topic: string) => void;
  customInterest: string;
  setCustomInterest: (value: string) => void;
  addCustomInterest: () => void;
}) {
  const { interests } = answers;
  const customTopics = interests.topics.filter(
    (t) => !INTEREST_OPTIONS.includes(t as (typeof INTEREST_OPTIONS)[number])
  );
  return (
    <>
      <Field
        label="Interests"
        required
        hint="Select everything that applies — pick at least one."
        error={errors.topics}
      >
        <div className={styles.chips}>
          {INTEREST_OPTIONS.map((topic) => (
            <button
              key={topic}
              type="button"
              className={`${styles.chip} ${
                interests.topics.includes(topic) ? styles.chipSelected : ""
              }`}
              aria-pressed={interests.topics.includes(topic)}
              onClick={() => toggleTopic(topic)}
            >
              {topic}
            </button>
          ))}
          {customTopics.map((topic) => (
            <button
              key={topic}
              type="button"
              className={`${styles.chip} ${styles.chipSelected}`}
              aria-pressed
              onClick={() => toggleTopic(topic)}
            >
              {topic} ✕
            </button>
          ))}
        </div>
        <div className={styles.inlineAdd}>
          <input
            className={styles.input}
            type="text"
            value={customInterest}
            maxLength={40}
            placeholder="Add your own…"
            onChange={(e) => setCustomInterest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomInterest();
              }
            }}
          />
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={addCustomInterest}
          >
            Add
          </button>
        </div>
      </Field>

      <Field
        label="What do you enjoy in a conversation or connection?"
        htmlFor="preferences"
        hint="Optional — tell us what you're drawn to."
      >
        <textarea
          id="preferences"
          className={styles.textarea}
          value={interests.preferences}
          maxLength={600}
          onChange={(e) => update("interests", { preferences: e.target.value })}
          placeholder="e.g. People who can laugh at themselves and love trying new food…"
        />
      </Field>
    </>
  );
}

function SocialStyleStep({ answers, errors, update }: StepProps) {
  const { socialStyle } = answers;
  return (
    <>
      <Scale
        label="Flirting comfort"
        hint="How comfortable are you with playful or flirty conversation?"
        value={socialStyle.flirtingComfort}
        lowLabel="Not comfortable"
        highLabel="Very comfortable"
        onChange={(v) => update("socialStyle", { flirtingComfort: v })}
      />

      <Field
        label="How do you like to start conversations?"
        required
        error={errors.initiationStyle}
      >
        <div className={styles.options}>
          {INITIATION_STYLE_OPTIONS.map((o) => (
            <label
              key={o.value}
              className={`${styles.option} ${
                socialStyle.initiationStyle === o.value
                  ? styles.optionSelected
                  : ""
              }`}
            >
              <input
                type="radio"
                name="initiationStyle"
                value={o.value}
                checked={socialStyle.initiationStyle === o.value}
                onChange={() => update("socialStyle", { initiationStyle: o.value })}
              />
              {o.label}
            </label>
          ))}
        </div>
      </Field>
    </>
  );
}

function BoundariesStep({
  answers,
  errors,
  update,
  customAvoid,
  setCustomAvoid,
  addTopicToAvoid,
  removeTopicToAvoid,
}: StepProps & {
  customAvoid: string;
  setCustomAvoid: (value: string) => void;
  addTopicToAvoid: () => void;
  removeTopicToAvoid: (value: string) => void;
}) {
  const { boundaries } = answers;
  return (
    <>
      <Field
        label="Private boundaries"
        htmlFor="privateBoundaries"
        hint="Anything your clone should never share or discuss on your behalf (optional)."
      >
        <textarea
          id="privateBoundaries"
          className={styles.textarea}
          value={boundaries.privateBoundaries}
          maxLength={600}
          onChange={(e) =>
            update("boundaries", { privateBoundaries: e.target.value })
          }
          placeholder="e.g. Don't discuss my job, exact location, or past relationships…"
        />
      </Field>

      <Field
        label="Topics to avoid"
        hint="Add specific subjects your clone should steer clear of (optional)."
      >
        <div className={styles.inlineAdd}>
          <input
            className={styles.input}
            type="text"
            value={customAvoid}
            maxLength={40}
            placeholder="Add a topic…"
            onChange={(e) => setCustomAvoid(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTopicToAvoid();
              }
            }}
          />
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={addTopicToAvoid}
          >
            Add
          </button>
        </div>
        {boundaries.topicsToAvoid.length > 0 && (
          <div className={styles.tagList}>
            {boundaries.topicsToAvoid.map((topic) => (
              <span key={topic} className={styles.tag}>
                {topic}
                <button
                  type="button"
                  className={styles.tagRemove}
                  aria-label={`Remove ${topic}`}
                  onClick={() => removeTopicToAvoid(topic)}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
      </Field>

      <Field label="" error={errors.privacyAcknowledged}>
        <label className={styles.checkboxRow}>
          <input
            type="checkbox"
            checked={boundaries.privacyAcknowledged}
            onChange={(e) =>
              update("boundaries", { privacyAcknowledged: e.target.checked })
            }
          />
          <span>
            I understand my answers will be used to generate an AI clone that
            represents me, and that it will respect the boundaries I&apos;ve set.
          </span>
        </label>
      </Field>
    </>
  );
}
