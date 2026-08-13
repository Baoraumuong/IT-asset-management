import { NextResponse } from "next/server";
import { isStaff, requireUser, responseError } from "@/lib/api/auth";

export async function GET() {
  const { supabase, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (!isStaff(role)) {
    return responseError("Only staff can view users.", 403);
  }

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("user_name", { ascending: true });

  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}
