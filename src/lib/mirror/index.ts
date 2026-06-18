// Public entry point for mirror-profile generation.
//
// `generateMirrorProfile` is the framework-agnostic service: it asks a provider
// for a raw response and validates it into a typed `MirrorProfileOutput`.
// `getMirrorProvider` selects the provider implementation. Today only the
// deterministic mock exists; the `MIRROR_LLM_PROVIDER` env var leaves room for
// real providers without changing call sites.

import { MockMirrorProfileProvider } from "./mock-provider";
import type { MirrorProfileProvider } from "./provider";
import type { MirrorProfileInput, MirrorProfileOutput } from "./types";
import { parseMirrorProfileOutput } from "./validation";

export type {
  MirrorProfileInput,
  MirrorProfileOutput,
  SafetyBoundary,
} from "./types";
export type { MirrorProfileProvider } from "./provider";
export {
  MirrorProfileValidationError,
  parseMirrorProfileOutput,
} from "./validation";
export { MockMirrorProfileProvider } from "./mock-provider";
export type { EditableMirrorProfile, SanitizeResult } from "./review";
export { deriveEditableProfile, sanitizeEditableProfile } from "./review";

// Returns the configured provider. Defaults to the deterministic mock, which is
// also the only safe choice for local development and tests.
export function getMirrorProvider(): MirrorProfileProvider {
  const configured = (process.env.MIRROR_LLM_PROVIDER ?? "mock").toLowerCase();
  switch (configured) {
    case "mock":
      return new MockMirrorProfileProvider();
    default:
      throw new Error(
        `Unknown MIRROR_LLM_PROVIDER "${configured}". Supported providers: mock.`
      );
  }
}

// Generates a validated mirror profile from onboarding answers. The provider is
// injectable so tests (and future callers) can supply their own; it defaults to
// whatever `getMirrorProvider` resolves. Throws `MirrorProfileValidationError`
// if the provider returns a malformed response.
export async function generateMirrorProfile(
  input: MirrorProfileInput,
  provider: MirrorProfileProvider = getMirrorProvider()
): Promise<MirrorProfileOutput> {
  const raw = await provider.generateMirrorProfile(input);
  return parseMirrorProfileOutput(raw);
}
