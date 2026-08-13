import { NextResponse } from "next/server";
import { requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ assetId: string }>;
};

export async function GET(_req: Request, context: Context) {
  const { supabase, error: authError } = await requireUser();
  if (authError) return authError;

  const { assetId } = await context.params;
  const { data, error } = await supabase
    .from("asset_history")
    .select("*")
    .eq("asset_id", assetId)
    .order("created_at", { ascending: false });

  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}
