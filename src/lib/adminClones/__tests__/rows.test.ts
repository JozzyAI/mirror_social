import { describe, it, expect } from "vitest";
import {
  buildFakeCloneRows,
  buildRealCloneRows,
  sortCloneRows,
  type OnboardingBasic,
} from "../rows";

describe("buildRealCloneRows", () => {
  it("joins onboarding basic info (city, intent) by user id", () => {
    const basicByUserId = new Map<string, OnboardingBasic | null>([
      ["user-1", { city: "Austin, TX", intent: "dating" }],
    ]);

    const rows = buildRealCloneRows(
      [
        {
          id: "profile-1",
          userId: "user-1",
          cloneName: "Alex",
          interests: ["Music", "Travel"],
          approvedAt: "2026-06-01T00:00:00.000Z",
        },
      ],
      basicByUserId
    );

    expect(rows).toEqual([
      {
        id: "profile-1",
        source: "real",
        cloneName: "Alex",
        intent: "dating",
        city: "Austin, TX",
        interests: ["Music", "Travel"],
        approvalStatus: `Approved ${new Date("2026-06-01T00:00:00.000Z").toLocaleDateString()}`,
      },
    ]);
  });

  it("falls back gracefully when onboarding data or clone name is missing", () => {
    const rows = buildRealCloneRows(
      [
        {
          id: "profile-2",
          userId: "user-2",
          cloneName: null,
          interests: null,
          approvedAt: null,
        },
      ],
      new Map()
    );

    expect(rows[0].cloneName).toBe("Unnamed clone");
    expect(rows[0].intent).toBe("Unspecified");
    expect(rows[0].city).toBe("Unspecified");
    expect(rows[0].interests).toEqual([]);
    expect(rows[0].approvalStatus).toBe("Approved");
  });
});

describe("buildFakeCloneRows", () => {
  it("maps fake profile rows, tolerating non-array interests", () => {
    const rows = buildFakeCloneRows([
      {
        id: "fake-1",
        cloneName: "Maya",
        city: "Austin, TX",
        intent: "dating",
        interests: ["Music", "Travel"],
        approved: true,
      },
      {
        id: "fake-2",
        cloneName: "Sam",
        city: "Portland, OR",
        intent: "friendship",
        interests: null,
        approved: false,
      },
    ]);

    expect(rows[0]).toEqual({
      id: "fake-1",
      source: "fake",
      cloneName: "Maya",
      intent: "dating",
      city: "Austin, TX",
      interests: ["Music", "Travel"],
      approvalStatus: "Approved",
    });
    expect(rows[1].interests).toEqual([]);
    expect(rows[1].approvalStatus).toBe("Pending");
  });
});

describe("sortCloneRows", () => {
  it("sorts by clone name without mutating the input", () => {
    const input = [
      { id: "1", source: "real" as const, cloneName: "Zara", intent: "dating", city: "X", interests: [], approvalStatus: "Approved" },
      { id: "2", source: "fake" as const, cloneName: "Amir", intent: "dating", city: "Y", interests: [], approvalStatus: "Approved" },
    ];
    const sorted = sortCloneRows(input);
    expect(sorted.map((r) => r.cloneName)).toEqual(["Amir", "Zara"]);
    expect(input.map((r) => r.cloneName)).toEqual(["Zara", "Amir"]);
  });
});
