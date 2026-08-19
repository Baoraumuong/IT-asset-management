import { NextResponse } from "next/server";
import {
  isAssetStatus,
  isStaff,
  logHistory,
  requireUser,
  responseError,
} from "@/lib/api/auth";
import type { TablesUpdate } from "@/database.types";

type Context = {
  params: Promise<{ assetId: string }>;
};

export async function GET(_req: Request, context: Context) {
  const { supabase, error: authError } = await requireUser();
  if (authError) return authError;

  const { assetId } = await context.params;
  const { data: asset, error } = await supabase
    .from("assets")
    .select("*")
    .eq("asset_id", assetId)
    .single();

  if (error || !asset) {
    return responseError(error?.message || `asset id '${assetId}' not found`, 404);
  }

  return NextResponse.json(asset);
}

export async function PATCH(req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (!isStaff(role)) {
    return responseError("Only managers can update inventory items.", 403);
  }

  const { assetId } = await context.params;
  const body = await req.json().catch(() => null);
  const update: TablesUpdate<"assets"> = {};

  if (typeof body?.assetName === "string") update.asset_name = body.assetName.trim();
  if (typeof body?.asset_name === "string") update.asset_name = body.asset_name.trim();
  if (typeof body?.category === "string") update.category = body.category;
  if ("serial" in (body || {})) update.serial = typeof body?.serial === "string" ? body.serial : null;
  if ("expirationDate" in (body || {})) {
    update.expiration_date = typeof body?.expirationDate === "string" ? body.expirationDate : null;
  }
  if ("expiration_date" in (body || {})) {
    update.expiration_date = typeof body?.expiration_date === "string" ? body.expiration_date : null;
  }
  if ("purchaseCost" in (body || {})) update.purchase_cost = Number(body.purchaseCost) || null;
  if ("purchase_cost" in (body || {})) update.purchase_cost = Number(body.purchase_cost) || null;

  if ("status" in (body || {})) {
    if (!isAssetStatus(body.status)) {
      return responseError("status is invalid.", 400);
    }
    update.status = body.status;
  }

  if (!Object.keys(update).length) {
    return responseError("No valid asset fields provided.", 400);
  }

  if (update.status && update.status !== "deployed") {
    const { data: checkout } = await supabase
      .from("checkout_assets")
      .select("checked_out_to")
      .eq("asset_id", assetId)
      .maybeSingle();

    const { error: checkoutError } = await supabase
      .from("checkout_assets")
      .delete()
      .eq("asset_id", assetId);

    if (checkoutError) return responseError(checkoutError.message, 500);

    if (checkout) {
      const historyError = await logHistory({
        supabase,
        action: "check_in_asset",
        actorId: user!.id,
        targetUserId: checkout.checked_out_to,
        assetId,
        note: `Checked in while changing status to ${update.status}.`,
      });
      if (historyError) return responseError(historyError, 500);
    }
  }

  const { data: asset, error } = await supabase
    .from("assets")
    .update(update)
    .eq("asset_id", assetId)
    .select("*")
    .single();

  if (error || !asset) {
    return responseError(error?.message || `asset id '${assetId}' not found`, 404);
  }

  const historyError = await logHistory({
    supabase,
    action: "update_asset_status",
    actorId: user!.id,
    assetId,
    note: update.status ? `Updated inventory status to ${update.status}.` : "Updated inventory item.",
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(asset);
}

export async function DELETE(_req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can delete inventory items.", 403);
  }

  const { assetId } = await context.params;
  const deletedAt = new Date().toISOString();
  const { data: asset } = await supabase
    .from("assets")
    .select("asset_id, asset_name")
    .eq("asset_id", assetId)
    .maybeSingle();

  if (!asset) {
    return responseError(`asset id '${assetId}' not found`, 404);
  }

  const { error } = await supabase
    .from("assets")
    .delete()
    .eq("asset_id", assetId);

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "delete_asset",
    actorId: user!.id,
    note: `Removed inventory item ${asset.asset_name} (${assetId}).`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json({ assetId, deletedAt }, { status: 202 });
}
