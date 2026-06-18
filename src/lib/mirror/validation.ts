// Validation for raw provider responses.
//
// Providers return `unknown` (a real LLM may emit malformed or partial JSON).
// `parseMirrorProfileOutput` is the single trust boundary: it either returns a
// fully-shaped `MirrorProfileOutput` or throws a `MirrorProfileValidationError`
// whose message lists every problem found, so callers can surface an actionable
// error instead of a vague failure.

import type { MirrorProfileOutput, SafetyBoundary } from "./types";

export class MirrorProfileValidationError extends Error {
  // Per-field problems, e.g. `["userFacingSummary: expected a non-empty string"]`.
  readonly issues: string[];

  constructor(issues: string[]) {
    super(
      `Malformed mirror profile response: ${issues.join("; ")}`
    );
    this.name = "MirrorProfileValidationError";
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Collects an issue when `value` is not a non-empty (after trim) string.
function checkNonEmptyString(
  value: unknown,
  field: string,
  issues: string[]
): string | undefined {
  if (typeof value !== "string") {
    issues.push(`${field}: expected a string`);
    return undefined;
  }
  if (value.trim().length === 0) {
    issues.push(`${field}: expected a non-empty string`);
    return undefined;
  }
  return value;
}

// Collects an issue unless `value` is an array of non-empty strings. Returns the
// cleaned array (trimmed, empties dropped) so a structurally-valid-but-sloppy
// list still produces usable data.
function checkStringArray(
  value: unknown,
  field: string,
  issues: string[]
): string[] {
  if (!Array.isArray(value)) {
    issues.push(`${field}: expected an array of strings`);
    return [];
  }
  const cleaned: string[] = [];
  value.forEach((item, index) => {
    if (typeof item !== "string") {
      issues.push(`${field}[${index}]: expected a string`);
      return;
    }
    const trimmed = item.trim();
    if (trimmed.length > 0) cleaned.push(trimmed);
  });
  return cleaned;
}

// Parses and validates a raw provider response into a `MirrorProfileOutput`.
// Throws `MirrorProfileValidationError` (with every issue) on any problem.
export function parseMirrorProfileOutput(raw: unknown): MirrorProfileOutput {
  const issues: string[] = [];

  if (!isRecord(raw)) {
    throw new MirrorProfileValidationError([
      "response: expected a JSON object",
    ]);
  }

  const userFacingSummary = checkNonEmptyString(
    raw.userFacingSummary,
    "userFacingSummary",
    issues
  );
  const internalPolicy = checkNonEmptyString(
    raw.internalPolicy,
    "internalPolicy",
    issues
  );
  const embeddingText = checkNonEmptyString(
    raw.embeddingText,
    "embeddingText",
    issues
  );

  let safetyBoundary: SafetyBoundary | undefined;
  if (!isRecord(raw.safetyBoundary)) {
    issues.push("safetyBoundary: expected an object");
  } else {
    const sb = raw.safetyBoundary;
    const neverShare = checkStringArray(
      sb.neverShare,
      "safetyBoundary.neverShare",
      issues
    );
    const requiresUserApproval = checkStringArray(
      sb.requiresUserApproval,
      "safetyBoundary.requiresUserApproval",
      issues
    );
    // Both categories must be present and non-empty: a clone with no
    // never-share rules or no approval-gated actions is unsafe to deploy.
    if (neverShare.length === 0) {
      issues.push("safetyBoundary.neverShare: expected at least one category");
    }
    if (requiresUserApproval.length === 0) {
      issues.push(
        "safetyBoundary.requiresUserApproval: expected at least one category"
      );
    }
    let notes: string | undefined;
    if (sb.notes !== undefined) {
      if (typeof sb.notes === "string") {
        const trimmed = sb.notes.trim();
        notes = trimmed.length > 0 ? trimmed : undefined;
      } else {
        issues.push("safetyBoundary.notes: expected a string");
      }
    }
    safetyBoundary = { neverShare, requiresUserApproval, notes };
  }

  if (issues.length > 0 || !userFacingSummary || !internalPolicy || !embeddingText || !safetyBoundary) {
    throw new MirrorProfileValidationError(
      issues.length > 0 ? issues : ["response: missing required fields"]
    );
  }

  return {
    userFacingSummary,
    internalPolicy,
    safetyBoundary,
    embeddingText,
  };
}
