import { NextResponse } from "next/server";
import { isRole, logHistory, requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can assign user roles.", 403);
  }

  const { userId } = await context.params;
  const body = await req.json().catch(() => null);
  const nextRole = body?.role;

  if (!userId || !isRole(nextRole)) {
    return responseError("role must be user, admin, or manager.", 400);
  }

  if (userId === user!.id) {
    return responseError("Managers cannot change their own role.", 403);
  }

  const { data: profile, error } = await supabase
    .from("users")
    .update({ role: nextRole })
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !profile) {
    return responseError(error?.message || `user id '${userId}' not found`, 404);
  }

  const historyError = await logHistory({
    supabase,
    action: "assign_role",
    actorId: user!.id,
    targetUserId: userId,
    note: `Assigned role ${nextRole}.`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(profile);
}
