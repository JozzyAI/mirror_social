// LLM provider abstraction for mirror-profile generation.
//
// A provider is anything that can turn onboarding answers into a raw
// mirror-profile response. The return type is intentionally `unknown`: a real
// LLM provider produces free-form JSON that cannot be trusted to match our
// schema, so every response must pass through `parseMirrorProfileOutput`
// (see ./validation) before use. Modeling the boundary this way keeps the mock
// provider and any future real provider (e.g. Anthropic, OpenAI) honest and
// exercises the validation path in tests.

import type { MirrorProfileInput } from "./types";

export interface MirrorProfileProvider {
  // Stable identifier for logging / persistence (e.g. "mock", "anthropic").
  readonly name: string;

  // Produce a raw, unvalidated mirror-profile response from onboarding answers.
  generateMirrorProfile(input: MirrorProfileInput): Promise<unknown>;
}
