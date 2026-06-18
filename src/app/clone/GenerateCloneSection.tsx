"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { generateAndSaveMirrorProfile } from "./actions";

// Triggers mirror-profile generation for the signed-in user and refreshes the
// page so the freshly-saved profile renders. `hasProfile` only changes the
// button label (generate vs. regenerate).
export default function GenerateCloneSection({ hasProfile }: { hasProfile: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleGenerate() {
    setError(null);
    startTransition(async () => {
      const result = await generateAndSaveMirrorProfile();
      if (!result.ok) {
        setError(result.error ?? "Generation failed.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <section>
      <button type="button" onClick={handleGenerate} disabled={isPending}>
        {isPending
          ? "Generating…"
          : hasProfile
            ? "Regenerate clone profile"
            : "Generate clone profile"}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
