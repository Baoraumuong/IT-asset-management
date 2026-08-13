import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api/auth";

export async function GET() {
  const { profile, role, error: authError } = await requireUser();
  if (authError) return authError;

  return NextResponse.json({ profile, role });
}
