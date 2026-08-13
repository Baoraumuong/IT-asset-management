import { NextResponse } from "next/server";
import { isStaff, requireUser, responseError } from "@/lib/api/auth";

export async function GET(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const assetId = url.searchParams.get("assetId");
  const userId = url.searchParams.get("userId");
  let query = supabase
    .from("asset_history")
    .select("*")
    .order("created_at", { ascending: false });

  if (isStaff(role)) {
    if (userId) query = query.or(`actor_id.eq.${userId},target_user_id.eq.${userId}`);
  } else {
    query = query.or(`actor_id.eq.${user!.id},target_user_id.eq.${user!.id}`);
  }

  if (action) query = query.eq("action", action);
  if (assetId) query = query.eq("asset_id", assetId);

  const { data, error } = await query;
  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}
