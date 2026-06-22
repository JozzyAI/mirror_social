// Shared types for the internal clone list (/admin/clones).

export type CloneListSource = "real" | "fake";

// One row of the unified real + fake clone table.
export interface CloneListRow {
  id: string;
  source: CloneListSource;
  cloneName: string;
  intent: string;
  city: string;
  interests: string[];
  approvalStatus: string;
}
