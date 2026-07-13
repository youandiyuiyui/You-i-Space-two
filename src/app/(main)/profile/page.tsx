import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { Icon } from "@/components/Icon";
import { initial } from "@/lib/format";
import { ProfileEditForm } from "./ProfileEditForm";
import { requestVerifyAction } from "./actions";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const myId = user!.id;

  const [{ data: profile }, { data: stats }, { data: support }] = await Promise.all([
    supabase
      .from("profiles")
      .select("nickname, bio, phone, is_verified, verify_requested")
      .eq("id", myId)
      .single(),
    supabase
      .from("profile_stats")
      .select("avg_stars, review_count")
      .eq("profile_id", myId)
      .maybeSingle(),
    supabase
      .from("profile_support_stats")
      .select("completed_count")
      .eq("profile_id", myId)
      .maybeSingle(),
  ]);

  const requestVerify = requestVerifyAction;

  return (
    <div className="screen active profile-screen">
      <AppHeader />

      <div className="profile-hero">
        <div className="avatar xl" style={{ margin: "0 auto" }}>
          {initial(profile?.nickname)}
          {profile?.is_verified && (
            <span className="v">
              <Icon name="check" />
            </span>
          )}
        </div>
        <div className="prof-name">{profile?.nickname ?? "利用者"}</div>
        <div className="prof-bio">{profile?.bio ?? "自己紹介はまだありません"}</div>
        <div className="prof-roles">
          {profile?.is_verified ? (
            <span className="prof-role">本人確認済み</span>
          ) : profile?.verify_requested ? (
            <span className="prof-role">本人確認 申請中</span>
          ) : null}
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-num">{support?.completed_count ?? 0}</div>
          <div className="stat-label">完了した支援</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">
            {stats?.avg_stars != null ? stats.avg_stars.toFixed(1) : "—"}
          </div>
          <div className="stat-label">評価平均</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{stats?.review_count ?? 0}</div>
          <div className="stat-label">評価件数</div>
        </div>
      </div>

      {!profile?.is_verified && !profile?.verify_requested && (
        <div style={{ padding: "0 18px 8px" }}>
          <form action={requestVerify}>
            <button className="btn-secondary" type="submit">
              本人確認を申請する
            </button>
          </form>
        </div>
      )}

      <ProfileEditForm
        initialNickname={profile?.nickname ?? ""}
        initialBio={profile?.bio ?? ""}
        initialPhone={profile?.phone ?? ""}
      />
    </div>
  );
}
