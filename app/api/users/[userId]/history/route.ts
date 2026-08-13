import { NextResponse } from "next/server";
import { isStaff, requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ userId: string }>;
};

export async function GET(_req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  const { userId } = await context.params;

  if (!isStaff(role) && userId !== user!.id) {
    return responseError("You can only view your own history.", 403);
  }

  const { data, error } = await supabase
    .from("asset_history")
    .select("*")
    .or(`actor_id.eq.${userId},target_user_id.eq.${userId}`)
    .order("created_at", { ascending: false });

  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}
