import { NextResponse } from "next/server";
import { getProfile, isStaff, responseError } from "@/lib/api/auth";

export async function GET() {
  const { supabase, user, profile, role } = await getProfile();

  if (!user || !profile) {
    return responseError("You must be signed in to view the dashboard.", 401);
  }

  const requestsQuery = supabase
    .from("asset_requests")
    .select("*")
    .order("created_at", { ascending: false });

  const checkoutsQuery = supabase
    .from("checkout_assets")
    .select("*")
    .order("checkout_ts", { ascending: false });

  const historyQuery = supabase
    .from("asset_history")
    .select("*")
    .order("created_at", { ascending: false });

  const [assetsResult, requestsResult, checkoutsResult, usersResult, historyResult] =
    await Promise.all([
      supabase.from("assets").select("*").order("asset_name", { ascending: true }),
      isStaff(role)
        ? requestsQuery
        : requestsQuery.eq("requester_id", user.id),
      isStaff(role)
        ? checkoutsQuery
        : checkoutsQuery.eq("checked_out_to", user.id),
      isStaff(role)
        ? supabase.from("users").select("*").order("user_name", { ascending: true })
        : Promise.resolve({ data: [profile], error: null }),
      isStaff(role)
        ? historyQuery
        : historyQuery.or(`actor_id.eq.${user.id},target_user_id.eq.${user.id}`),
    ]);

  const firstError =
    assetsResult.error ||
    requestsResult.error ||
    checkoutsResult.error ||
    usersResult.error ||
    historyResult.error;

  if (firstError) {
    return responseError(firstError.message, 500);
  }

  return NextResponse.json({
    profile,
    role,
    assets: assetsResult.data || [],
    requests: requestsResult.data || [],
    checkouts: checkoutsResult.data || [],
    users: usersResult.data || [],
    history: historyResult.data || [],
  });
}
