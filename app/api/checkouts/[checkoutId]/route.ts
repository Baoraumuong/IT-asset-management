import { NextResponse } from "next/server";
import { logHistory, requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ checkoutId: string }>;
};

export async function DELETE(_req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can check in inventory items.", 403);
  }

  const { checkoutId } = await context.params;
  const checkedInAt = new Date().toISOString();
  const { data: checkout, error: checkoutLookupError } = await supabase
    .from("checkout_assets")
    .select("*")
    .eq("checkout_id", checkoutId)
    .single();

  if (checkoutLookupError || !checkout) {
    return responseError(checkoutLookupError?.message || `checkout id '${checkoutId}' not found`, 404);
  }

  const { error: checkoutError } = await supabase
    .from("checkout_assets")
    .delete()
    .eq("checkout_id", checkoutId);

  if (checkoutError) return responseError(checkoutError.message, 500);

  const { error: assetError } = await supabase
    .from("assets")
    .update({ status: "ready to deploy" })
    .eq("asset_id", checkout.asset_id);

  if (assetError) return responseError(assetError.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "check_in_asset",
    actorId: user!.id,
    targetUserId: checkout.checked_out_to,
    assetId: checkout.asset_id,
    note: "Checked in directly from inventory.",
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json({
    checkoutId,
    assetId: checkout.asset_id,
    checkedInAt,
  }, { status: 202 });
}
