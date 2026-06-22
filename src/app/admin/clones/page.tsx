import { createClient } from "@/lib/supabase/server";
import {
  buildFakeCloneRows,
  buildRealCloneRows,
  sortCloneRows,
  type OnboardingBasic,
} from "@/lib/adminClones";
import styles from "./clones.module.css";

// Internal, admin-style read-only list of every clone active in the social
// pool — both real (a user's approved mirror profile) and fake (seeded demo
// data). City and intent for real clones come from onboarding_responses since
// mirror_profiles doesn't duplicate them.
export default async function AdminClonesPage() {
  const supabase = await createClient();

  const { data: realProfiles } = await supabase
    .from("mirror_profiles")
    .select("id, user_id, clone_name, interests, approved_at")
    .eq("approved_by_user", true);

  const userIds = (realProfiles ?? []).map((p) => p.user_id);
  const { data: onboardingRows } =
    userIds.length > 0
      ? await supabase
          .from("onboarding_responses")
          .select("user_id, basic")
          .in("user_id", userIds)
      : { data: [] };

  const basicByUserId = new Map<string, OnboardingBasic | null>(
    (onboardingRows ?? []).map((row) => [
      row.user_id as string,
      row.basic as OnboardingBasic | null,
    ])
  );

  const realRows = buildRealCloneRows(
    (realProfiles ?? []).map((p) => ({
      id: p.id,
      userId: p.user_id,
      cloneName: p.clone_name,
      interests: p.interests,
      approvedAt: p.approved_at,
    })),
    basicByUserId
  );

  const { data: fakeProfiles } = await supabase
    .from("fake_mirror_profiles")
    .select("id, clone_name, city, intent, interests, approved")
    .eq("status", "active");

  const fakeRows = buildFakeCloneRows(
    (fakeProfiles ?? []).map((p) => ({
      id: p.id,
      cloneName: p.clone_name,
      city: p.city,
      intent: p.intent,
      interests: p.interests,
      approved: p.approved,
    }))
  );

  const rows = sortCloneRows([...realRows, ...fakeRows]);

  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Internal Clone List</h1>
      <p className={styles.subtitle}>
        {rows.length} clone{rows.length === 1 ? "" : "s"} active in the social
        pool — {realRows.length} real, {fakeRows.length} fake (seed/demo).
      </p>
      {rows.length === 0 ? (
        <p className={styles.empty}>No clones in the social pool yet.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Source</th>
              <th>Intent</th>
              <th>City</th>
              <th>Interests</th>
              <th>Approval status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.source}-${row.id}`}>
                <td>{row.cloneName}</td>
                <td>
                  <span
                    className={
                      row.source === "real" ? styles.badgeReal : styles.badgeFake
                    }
                  >
                    {row.source === "real" ? "Real" : "Fake"}
                  </span>
                </td>
                <td>{row.intent}</td>
                <td>{row.city}</td>
                <td>{row.interests.join(", ") || "—"}</td>
                <td>{row.approvalStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
