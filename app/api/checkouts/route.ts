import { NextResponse } from "next/server";
import { isStaff, logHistory, requireUser, responseError } from "@/lib/api/auth";

export async function GET(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  const url = new URL(req.url);
  const userId = url.searchParams.get("userId");
  const assetId = url.searchParams.get("assetId");
  let query = supabase
    .from("checkout_assets")
    .select("*")
    .order("checkout_ts", { ascending: false });

  if (isStaff(role)) {
    if (userId) query = query.eq("checked_out_to", userId);
  } else {
    query = query.eq("checked_out_to", user!.id);
  }

  if (assetId) query = query.eq("asset_id", assetId);

  const { data, error } = await query;
  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}

export async function POST(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can check out inventory items.", 403);
  }

  const body = await req.json().catch(() => null);
  const assetId = String(body?.assetId || body?.asset_id || "");
  const userId = String(body?.userId || body?.checked_out_to || "");

  if (!assetId || !userId) {
    return responseError("assetId and userId are required.", 400);
  }

  const { data: asset, error: assetError } = await supabase
    .from("assets")
    .select("asset_id, status")
    .eq("asset_id", assetId)
    .single();

  if (assetError || !asset) {
    return responseError(assetError?.message || `asset id '${assetId}' not found`, 404);
  }

  if (asset.status !== "ready to deploy") {
    return responseError("Selected item is not ready to deploy.", 400);
  }

  const { data: existingCheckout } = await supabase
    .from("checkout_assets")
    .select("checkout_id")
    .eq("asset_id", assetId)
    .maybeSingle();

  if (existingCheckout) {
    return responseError("This item is already checked out.", 409);
  }

  const { data: checkout, error: checkoutError } = await supabase
    .from("checkout_assets")
    .insert({
      asset_id: assetId,
      checked_out_to: userId,
      note: body?.note || null,
    })
    .select("*")
    .single();

  if (checkoutError) return responseError(checkoutError.message, 500);

  const { error: assetUpdateError } = await supabase
    .from("assets")
    .update({ status: "deployed" })
    .eq("asset_id", assetId);

  if (assetUpdateError) return responseError(assetUpdateError.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "checkout_asset",
    actorId: user!.id,
    targetUserId: userId,
    assetId,
    note: body?.note || "Checked out from inventory.",
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(checkout, { status: 201 });
}
