"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { EditableMirrorProfile } from "@/lib/mirror";
import {
  approveMirrorProfile,
  generateAndSaveMirrorProfile,
  updateMirrorProfile,
} from "./actions";
import styles from "./clone.module.css";

// The full clone view passed from the server page: the editable sections plus
// approval state and generation provenance.
export interface CloneProfileView extends EditableMirrorProfile {
  approvedByUser: boolean;
  approvedAt: string | null;
  generationProvider: string | null;
  generatedAt: string | null;
}

interface Props {
  profile: CloneProfileView | null;
  // True when the user has completed onboarding, so (re)generation is possible.
  canGenerate: boolean;
}

type Message = { kind: "error" | "success"; text: string } | null;

function linesToText(lines: string[]): string {
  return lines.join("\n");
}

function textToLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

export default function CloneProfileManager({ profile, canGenerate }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  // Edit-mode draft state.
  const [cloneName, setCloneName] = useState("");
  const [personalitySummary, setPersonalitySummary] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [newInterest, setNewInterest] = useState("");
  const [socialStyle, setSocialStyle] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [neverShareText, setNeverShareText] = useState("");
  const [requiresApprovalText, setRequiresApprovalText] = useState("");
  const [notes, setNotes] = useState("");

  function startEditing() {
    if (!profile) return;
    setCloneName(profile.cloneName);
    setPersonalitySummary(profile.personalitySummary);
    setInterests([...profile.interests]);
    setNewInterest("");
    setSocialStyle(profile.socialStyle);
    setLookingFor(profile.lookingFor);
    setNeverShareText(linesToText(profile.boundaries.neverShare));
    setRequiresApprovalText(linesToText(profile.boundaries.requiresUserApproval));
    setNotes(profile.boundaries.notes ?? "");
    setMessage(null);
    setEditing(true);
  }

  function addInterest() {
    const value = newInterest.trim();
    if (value && !interests.includes(value)) setInterests([...interests, value]);
    setNewInterest("");
  }

  function removeInterest(value: string) {
    setInterests(interests.filter((i) => i !== value));
  }

  function handleSave() {
    const draft: EditableMirrorProfile = {
      cloneName,
      personalitySummary,
      interests,
      socialStyle,
      lookingFor,
      boundaries: {
        neverShare: textToLines(neverShareText),
        requiresUserApproval: textToLines(requiresApprovalText),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      },
    };
    setMessage(null);
    startTransition(async () => {
      const result = await updateMirrorProfile(draft);
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error ?? "Could not save." });
        return;
      }
      setEditing(false);
      setMessage({
        kind: "success",
        text: "Profile saved. Review and approve it to activate your clone.",
      });
      router.refresh();
    });
  }

  function handleRegenerate() {
    setMessage(null);
    startTransition(async () => {
      const result = await generateAndSaveMirrorProfile();
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error ?? "Generation failed." });
        return;
      }
      setEditing(false);
      setMessage({
        kind: "success",
        text: "Clone regenerated from your onboarding answers. Approve it to activate.",
      });
      router.refresh();
    });
  }

  function handleApprove() {
    setMessage(null);
    startTransition(async () => {
      const result = await approveMirrorProfile();
      if (!result.ok) {
        setMessage({ kind: "error", text: result.error ?? "Could not approve." });
        return;
      }
      setMessage({
        kind: "success",
        text: "Clone approved — it's now active in the social pool.",
      });
      router.refresh();
    });
  }

  // No clone yet: prompt to generate.
  if (!profile) {
    return (
      <div>
        <div className={styles.empty}>
          <p>
            Your clone hasn&apos;t been generated yet. Generate it from your
            onboarding answers to review and approve it.
          </p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            onClick={handleRegenerate}
            disabled={isPending || !canGenerate}
          >
            {isPending ? "Generating…" : "Generate clone profile"}
          </button>
        </div>
        {!canGenerate && (
          <p className={`${styles.message} ${styles.error}`}>
            Complete the onboarding questionnaire first.
          </p>
        )}
        {message && (
          <p
            role="alert"
            className={`${styles.message} ${
              message.kind === "error" ? styles.error : styles.success
            }`}
          >
            {message.text}
          </p>
        )}
      </div>
    );
  }

  const approved = profile.approvedByUser;

  return (
    <div>
      {/* Social-pool / approval status */}
      <div
        className={`${styles.statusBanner} ${
          approved ? styles.statusApproved : styles.statusUnapproved
        }`}
        role="status"
      >
        <span
          className={`${styles.statusDot} ${
            approved ? styles.statusDotApproved : styles.statusDotUnapproved
          }`}
          aria-hidden
        />
        <span>
          <span className={styles.statusTitle}>
            {approved
              ? "Active in the social pool"
              : "Not active in the social pool"}
          </span>
          {" — "}
          {approved
            ? "you've approved this clone."
            : "review the profile below, then approve it to activate your clone."}
        </span>
      </div>

      <section className={styles.card}>
        {editing ? (
          <EditForm
            cloneName={cloneName}
            setCloneName={setCloneName}
            personalitySummary={personalitySummary}
            setPersonalitySummary={setPersonalitySummary}
            interests={interests}
            newInterest={newInterest}
            setNewInterest={setNewInterest}
            addInterest={addInterest}
            removeInterest={removeInterest}
            socialStyle={socialStyle}
            setSocialStyle={setSocialStyle}
            lookingFor={lookingFor}
            setLookingFor={setLookingFor}
            neverShareText={neverShareText}
            setNeverShareText={setNeverShareText}
            requiresApprovalText={requiresApprovalText}
            setRequiresApprovalText={setRequiresApprovalText}
            notes={notes}
            setNotes={setNotes}
          />
        ) : (
          <ReadView profile={profile} />
        )}
      </section>

      <div className={styles.actions}>
        {editing ? (
          <>
            <button
              type="button"
              className={`${styles.button} ${styles.primary}`}
              onClick={handleSave}
              disabled={isPending}
            >
              {isPending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.secondary}`}
              onClick={() => {
                setEditing(false);
                setMessage(null);
              }}
              disabled={isPending}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`${styles.button} ${styles.secondary}`}
              onClick={startEditing}
              disabled={isPending}
            >
              Edit profile
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.secondary}`}
              onClick={handleRegenerate}
              disabled={isPending || !canGenerate}
              title={
                canGenerate ? undefined : "Complete onboarding to regenerate."
              }
            >
              {isPending ? "Working…" : "Regenerate from answers"}
            </button>
            <span className={styles.spacer} />
            <button
              type="button"
              className={`${styles.button} ${styles.approve}`}
              onClick={handleApprove}
              disabled={isPending || approved}
            >
              {approved ? "Approved" : "Approve clone"}
            </button>
          </>
        )}
      </div>

      {message && (
        <p
          role="alert"
          className={`${styles.message} ${
            message.kind === "error" ? styles.error : styles.success
          }`}
        >
          {message.text}
        </p>
      )}

      <p className={styles.provenance}>
        Generated by {profile.generationProvider ?? "unknown"}
        {profile.generatedAt
          ? ` on ${new Date(profile.generatedAt).toLocaleString()}`
          : ""}
        .
        {approved && profile.approvedAt
          ? ` Approved on ${new Date(profile.approvedAt).toLocaleString()}.`
          : ""}
      </p>
    </div>
  );
}

function ReadView({ profile }: { profile: CloneProfileView }) {
  return (
    <>
      <div className={styles.section}>
        <div className={styles.sectionLabel}>Clone name</div>
        <div className={styles.cloneName}>{profile.cloneName}</div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionLabel}>Personality summary</div>
        <div className={styles.sectionValue}>{profile.personalitySummary}</div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionLabel}>Interests</div>
        {profile.interests.length > 0 ? (
          <div className={styles.tagList}>
            {profile.interests.map((topic) => (
              <span key={topic} className={styles.tag}>
                {topic}
              </span>
            ))}
          </div>
        ) : (
          <div className={styles.sectionValue}>No interests listed.</div>
        )}
      </div>

      <div className={styles.section}>
        <div className={styles.sectionLabel}>Social style</div>
        <div className={styles.sectionValue}>{profile.socialStyle}</div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionLabel}>Looking for</div>
        <div className={styles.sectionValue}>{profile.lookingFor}</div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionLabel}>Boundaries</div>
        <div className={styles.boundaryGroup}>
          <div className={styles.boundaryHeading}>Never shared</div>
          <ul className={styles.boundaryList}>
            {profile.boundaries.neverShare.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className={styles.boundaryGroup}>
          <div className={styles.boundaryHeading}>Requires your approval</div>
          <ul className={styles.boundaryList}>
            {profile.boundaries.requiresUserApproval.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        {profile.boundaries.notes && (
          <p className={styles.notes}>{profile.boundaries.notes}</p>
        )}
      </div>
    </>
  );
}

interface EditFormProps {
  cloneName: string;
  setCloneName: (v: string) => void;
  personalitySummary: string;
  setPersonalitySummary: (v: string) => void;
  interests: string[];
  newInterest: string;
  setNewInterest: (v: string) => void;
  addInterest: () => void;
  removeInterest: (v: string) => void;
  socialStyle: string;
  setSocialStyle: (v: string) => void;
  lookingFor: string;
  setLookingFor: (v: string) => void;
  neverShareText: string;
  setNeverShareText: (v: string) => void;
  requiresApprovalText: string;
  setRequiresApprovalText: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
}

function EditForm(props: EditFormProps) {
  return (
    <>
      <div className={styles.section}>
        <label className={styles.label} htmlFor="cloneName">
          Clone name
        </label>
        <input
          id="cloneName"
          className={styles.input}
          type="text"
          maxLength={50}
          value={props.cloneName}
          onChange={(e) => props.setCloneName(e.target.value)}
        />
      </div>

      <div className={styles.section}>
        <label className={styles.label} htmlFor="personalitySummary">
          Personality summary
        </label>
        <textarea
          id="personalitySummary"
          className={styles.textarea}
          maxLength={1000}
          value={props.personalitySummary}
          onChange={(e) => props.setPersonalitySummary(e.target.value)}
        />
      </div>

      <div className={styles.section}>
        <label className={styles.label}>Interests</label>
        <span className={styles.hint}>Add at least one.</span>
        {props.interests.length > 0 && (
          <div className={styles.tagList}>
            {props.interests.map((topic) => (
              <span key={topic} className={styles.tag}>
                {topic}
                <button
                  type="button"
                  className={styles.tagRemove}
                  aria-label={`Remove ${topic}`}
                  onClick={() => props.removeInterest(topic)}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        <div className={styles.inlineAdd}>
          <input
            className={styles.input}
            type="text"
            maxLength={40}
            placeholder="Add an interest…"
            value={props.newInterest}
            onChange={(e) => props.setNewInterest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                props.addInterest();
              }
            }}
          />
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={props.addInterest}
          >
            Add
          </button>
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label} htmlFor="socialStyle">
          Social style
        </label>
        <textarea
          id="socialStyle"
          className={styles.textarea}
          maxLength={600}
          value={props.socialStyle}
          onChange={(e) => props.setSocialStyle(e.target.value)}
        />
      </div>

      <div className={styles.section}>
        <label className={styles.label} htmlFor="lookingFor">
          Looking for
        </label>
        <textarea
          id="lookingFor"
          className={styles.textarea}
          maxLength={600}
          value={props.lookingFor}
          onChange={(e) => props.setLookingFor(e.target.value)}
        />
      </div>

      <div className={styles.section}>
        <label className={styles.label} htmlFor="neverShare">
          Boundaries — never shared
        </label>
        <span className={styles.hint}>One item per line. Keep at least one.</span>
        <textarea
          id="neverShare"
          className={styles.textarea}
          value={props.neverShareText}
          onChange={(e) => props.setNeverShareText(e.target.value)}
        />

        <label
          className={styles.label}
          htmlFor="requiresApproval"
          style={{ marginTop: "0.85rem" }}
        >
          Boundaries — requires your approval
        </label>
        <span className={styles.hint}>One item per line. Keep at least one.</span>
        <textarea
          id="requiresApproval"
          className={styles.textarea}
          value={props.requiresApprovalText}
          onChange={(e) => props.setRequiresApprovalText(e.target.value)}
        />

        <label
          className={styles.label}
          htmlFor="notes"
          style={{ marginTop: "0.85rem" }}
        >
          Boundary notes (optional)
        </label>
        <textarea
          id="notes"
          className={styles.textarea}
          maxLength={600}
          value={props.notes}
          onChange={(e) => props.setNotes(e.target.value)}
        />
      </div>
    </>
  );
}
