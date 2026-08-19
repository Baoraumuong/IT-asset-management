import { NextResponse } from "next/server";
import { isStaff, logHistory, requireUser, responseError } from "@/lib/api/auth";

const requestTypes = new Set(["new_resource", "check_in", "replace_broken", "purchase"]);

export async function GET(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const type = url.searchParams.get("type");
  const requesterId = url.searchParams.get("requesterId");
  let query = supabase
    .from("asset_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (isStaff(role)) {
    if (requesterId) query = query.eq("requester_id", requesterId);
  } else {
    query = query.eq("requester_id", user!.id);
  }

  if (status) query = query.eq("status", status);
  if (type) query = query.eq("request_type", type);

  const { data, error } = await query;
  if (error) return responseError(error.message, 500);

  return NextResponse.json(data || []);
}

export async function POST(req: Request) {
  const { supabase, user, error: authError } = await requireUser();
  if (authError) return authError;

  const body = await req.json().catch(() => null);
  const requestType = String(body?.requestType || body?.request_type || "new_resource");
  const assetId = body?.assetId || body?.asset_id || null;

  if (!requestTypes.has(requestType)) {
    return responseError("requestType is invalid.", 400);
  }

  if (requestType === "new_resource" && assetId) {
    const { data: asset, error: assetError } = await supabase
      .from("assets")
      .select("*")
      .eq("asset_id", assetId)
      .single();

    if (assetError || !asset) {
      return responseError(assetError?.message || `asset id '${assetId}' not found`, 404);
    }

    if (asset.status !== "ready to deploy") {
      return responseError("This item is not available to request.", 400);
    }

    const { data: existingCheckout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .maybeSingle();

    if (existingCheckout) {
      return responseError("This item is already checked out.", 409);
    }

    const { data: request, error } = await supabase
      .from("asset_requests")
      .insert({
        request_type: "new_resource",
        status: "pending_manager",
        requester_id: user!.id,
        asset_id: assetId,
        requested_asset_name: asset.asset_name,
        category: asset.category,
        estimated_cost: asset.purchase_cost || null,
        reason: body?.reason || "Requested available inventory item.",
      })
      .select("*")
      .single();

    if (error) return responseError(error.message, 500);

    const historyError = await logHistory({
      supabase,
      action: "request_available_asset",
      actorId: user!.id,
      targetUserId: user!.id,
      assetId,
      requestId: request.request_id,
      note: `Requested available item ${asset.asset_name}.`,
    });
    if (historyError) return responseError(historyError, 500);

    return NextResponse.json(request, { status: 201 });
  }

  if (requestType === "check_in") {
    if (!assetId) return responseError("assetId is required.", 400);

    const { data: checkout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .eq("checked_out_to", user!.id)
      .maybeSingle();

    if (!checkout) return responseError("This item is not checked out to you.", 403);
  }

  const { data: request, error } = await supabase
    .from("asset_requests")
    .insert({
      request_type: requestType,
      status: "pending_manager",
      requester_id: user!.id,
      asset_id: assetId,
      requested_asset_name: body?.assetName || body?.requested_asset_name || null,
      category: body?.category || null,
      reason: body?.reason || null,
      estimated_cost: Number(body?.estimatedCost ?? body?.estimated_cost) || null,
    })
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: requestType === "check_in" ? "request_check_in" : "request_new_resource",
    actorId: user!.id,
    targetUserId: user!.id,
    assetId,
    requestId: request.request_id,
    note: body?.reason || `Created ${requestType} request.`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(request, { status: 201 });
}
