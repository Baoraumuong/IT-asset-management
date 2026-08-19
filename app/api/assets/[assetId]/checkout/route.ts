import { NextResponse } from "next/server";
import { logHistory, requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ assetId: string }>;
};

export async function DELETE(_req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can check in inventory items.", 403);
  }

  const { assetId } = await context.params;
  const checkedInAt = new Date().toISOString();
  const { data: checkout } = await supabase
    .from("checkout_assets")
    .select("*")
    .eq("asset_id", assetId)
    .maybeSingle();

  const { error: checkoutError } = await supabase
    .from("checkout_assets")
    .delete()
    .eq("asset_id", assetId);

  if (checkoutError) return responseError(checkoutError.message, 500);

  const { error: assetError } = await supabase
    .from("assets")
    .update({ status: "ready to deploy" })
    .eq("asset_id", assetId);

  if (assetError) return responseError(assetError.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "check_in_asset",
    actorId: user!.id,
    targetUserId: checkout?.checked_out_to,
    assetId,
    note: "Checked in directly from inventory.",
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json({ assetId, checkedInAt }, { status: 202 });
}
