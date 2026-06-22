// Pure transforms turning raw Supabase rows into the unified clone list shown
// on /admin/clones. Framework-agnostic so they can be unit-tested without a
// live database (mirrors the src/lib/mirror/review.ts pattern).

import type { CloneListRow } from "./types";

// A real, approved mirror profile joined with its onboarding "basic" section
// (city + intent live in onboarding_responses, not mirror_profiles).
export interface RealMirrorProfileRow {
  id: string;
  userId: string;
  cloneName: string | null;
  interests: string[] | null;
  approvedAt: string | null;
}

export interface OnboardingBasic {
  city?: string;
  intent?: string;
}

export interface FakeMirrorProfileRow {
  id: string;
  cloneName: string;
  city: string;
  intent: string;
  interests: unknown;
  approved: boolean;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export function buildRealCloneRows(
  profiles: RealMirrorProfileRow[],
  basicByUserId: Map<string, OnboardingBasic | null>
): CloneListRow[] {
  return profiles.map((profile) => {
    const basic = basicByUserId.get(profile.userId) ?? null;
    return {
      id: profile.id,
      source: "real",
      cloneName: profile.cloneName?.trim() || "Unnamed clone",
      intent: basic?.intent?.trim() || "Unspecified",
      city: basic?.city?.trim() || "Unspecified",
      interests: stringArray(profile.interests),
      approvalStatus: profile.approvedAt
        ? `Approved ${new Date(profile.approvedAt).toLocaleDateString()}`
        : "Approved",
    };
  });
}

export function buildFakeCloneRows(profiles: FakeMirrorProfileRow[]): CloneListRow[] {
  return profiles.map((profile) => ({
    id: profile.id,
    source: "fake",
    cloneName: profile.cloneName,
    intent: profile.intent,
    city: profile.city,
    interests: stringArray(profile.interests),
    approvalStatus: profile.approved ? "Approved" : "Pending",
  }));
}

export function sortCloneRows(rows: CloneListRow[]): CloneListRow[] {
  return [...rows].sort((a, b) => a.cloneName.localeCompare(b.cloneName));
}
