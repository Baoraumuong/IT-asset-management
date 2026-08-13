import { NextResponse } from "next/server";
import { isStaff, logHistory, requireUser, responseError } from "@/lib/api/auth";
import type { Tables } from "@/database.types";

type AssetRequest = Tables<"asset_requests">;
type Context = {
  params: Promise<{ requestId: string }>;
};

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function noteOrFallback(value: unknown, fallback: string) {
  return optionalString(value) || fallback;
}

export async function GET(_req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  const { requestId } = await context.params;
  let query = supabase
    .from("asset_requests")
    .select("*")
    .eq("request_id", requestId);

  if (!isStaff(role)) {
    query = query.eq("requester_id", user!.id);
  }

  const { data: request, error } = await query.single();

  if (error || !request) {
    return responseError(error?.message || `request id '${requestId}' not found`, 404);
  }

  return NextResponse.json(request);
}

export async function PATCH(req: Request, context: Context) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (!isStaff(role)) {
    return responseError("Only staff can update asset requests.", 403);
  }

  const { requestId } = await context.params;
  const body = await req.json().catch(() => null);
  const nextStatus = String(body?.status || "");
  const now = new Date().toISOString();
  const { data: request, error: requestError } = await supabase
    .from("asset_requests")
    .select("*")
    .eq("request_id", requestId)
    .single();

  if (requestError || !request) {
    return responseError(requestError?.message || `request id '${requestId}' not found`, 404);
  }

  if (nextStatus === "fulfilled") {
    if (role !== "admin") return responseError("Only admins can accept inventory requests.", 403);
    return fulfillRequest({ supabase, request, requestId, actorId: user!.id, body });
  }

  if (nextStatus === "completed") {
    if (role !== "admin") return responseError("Only admins can complete check-in requests.", 403);
    return completeCheckIn({ supabase, request, requestId, actorId: user!.id, body });
  }

  if (nextStatus === "pending_manager") {
    if (role !== "admin") return responseError("Only admins can pass requests to managers.", 403);

    const { data: updated, error } = await supabase
      .from("asset_requests")
      .update({
        status: "pending_manager",
        admin_note: noteOrFallback(body?.note, "Inventory unavailable; requesting purchase approval."),
        estimated_cost: Number(body?.estimatedCost ?? body?.estimated_cost) || null,
        updated_at: now,
      })
      .eq("request_id", requestId)
      .select("*")
      .single();

    if (error) return responseError(error.message, 500);
    const historyError = await logHistory({
      supabase,
      action: "pass_purchase_request",
      actorId: user!.id,
      targetUserId: request.requester_id,
      assetId: request.asset_id,
      requestId,
      note: noteOrFallback(body?.note, "Passed request to manager for purchase approval."),
    });
    if (historyError) return responseError(historyError, 500);

    return NextResponse.json(updated);
  }

  if (nextStatus === "approved") {
    if (role !== "manager") return responseError("Only managers can approve purchases.", 403);
    return approvePurchase({ supabase, request, requestId, actorId: user!.id, body });
  }

  if (nextStatus === "rejected") {
    const { data: updated, error } = await supabase
      .from("asset_requests")
      .update({
        status: "rejected",
        admin_note: role === "admin" ? optionalString(body?.note) : request.admin_note,
        manager_note: role === "manager" ? optionalString(body?.note) : request.manager_note,
        updated_at: now,
      })
      .eq("request_id", requestId)
      .select("*")
      .single();

    if (error) return responseError(error.message, 500);
    const historyError = await logHistory({
      supabase,
      action: "reject_request",
      actorId: user!.id,
      targetUserId: request.requester_id,
      assetId: request.asset_id,
      requestId,
      note: noteOrFallback(body?.note, "Rejected request."),
    });
    if (historyError) return responseError(historyError, 500);

    return NextResponse.json(updated);
  }

  return responseError("status is invalid.", 400);
}

export async function DELETE(_req: Request, context: Context) {
  const { supabase, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (role !== "manager") {
    return responseError("Only managers can delete asset requests.", 403);
  }

  const { requestId } = await context.params;
  const deletedAt = new Date().toISOString();
  const { data: request } = await supabase
    .from("asset_requests")
    .select("request_id")
    .eq("request_id", requestId)
    .maybeSingle();

  if (!request) return responseError(`request id '${requestId}' not found`, 404);

  const { error } = await supabase
    .from("asset_requests")
    .delete()
    .eq("request_id", requestId);

  if (error) return responseError(error.message, 500);

  return NextResponse.json({ requestId, deletedAt }, { status: 202 });
}

async function fulfillRequest({
  supabase,
  request,
  requestId,
  actorId,
  body,
}: {
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server-client").createSupabaseServerClient>>;
  request: AssetRequest;
  requestId: string;
  actorId: string;
  body: Record<string, unknown> | null;
}) {
  const assetId = String(body?.assetId || body?.asset_id || "");

  if (!assetId) return responseError("assetId is required.", 400);
  if (request.status !== "pending_admin") {
    return responseError("Only pending admin requests can be accepted.", 400);
  }
  if (!request.requester_id) {
    return responseError("This request has no requester to assign to.", 400);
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

  if (existingCheckout) return responseError("Selected item is already checked out.", 409);

  const { error: checkoutError } = await supabase.from("checkout_assets").insert({
    asset_id: assetId,
    checked_out_to: request.requester_id,
    note: optionalString(body?.note),
  });

  if (checkoutError) return responseError(checkoutError.message, 500);

  const { error: deployError } = await supabase
    .from("assets")
    .update({ status: "deployed" })
    .eq("asset_id", assetId);

  if (deployError) return responseError(deployError.message, 500);

  const { data: updated, error } = await supabase
    .from("asset_requests")
    .update({
      status: "fulfilled",
      asset_id: assetId,
      admin_note: optionalString(body?.note),
      updated_at: new Date().toISOString(),
    })
    .eq("request_id", requestId)
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "accept_request_checkout",
    actorId,
    targetUserId: request.requester_id,
    assetId,
    requestId,
    note: noteOrFallback(body?.note, "Accepted request and checked out item."),
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(updated);
}

async function completeCheckIn({
  supabase,
  request,
  requestId,
  actorId,
  body,
}: {
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server-client").createSupabaseServerClient>>;
  request: AssetRequest;
  requestId: string;
  actorId: string;
  body: Record<string, unknown> | null;
}) {
  if (!request.asset_id) return responseError("Request has no asset.", 400);

  const { error: checkoutError } = await supabase
    .from("checkout_assets")
    .delete()
    .eq("asset_id", request.asset_id);

  if (checkoutError) return responseError(checkoutError.message, 500);

  const { error: assetError } = await supabase
    .from("assets")
    .update({ status: "ready to deploy" })
    .eq("asset_id", request.asset_id);

  if (assetError) return responseError(assetError.message, 500);

  const { data: updated, error } = await supabase
    .from("asset_requests")
    .update({
      status: "completed",
      admin_note: optionalString(body?.note),
      updated_at: new Date().toISOString(),
    })
    .eq("request_id", requestId)
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "complete_check_in",
    actorId,
    targetUserId: request.requester_id,
    assetId: request.asset_id,
    requestId,
    note: noteOrFallback(body?.note, "Completed requested check-in."),
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(updated);
}

async function approvePurchase({
  supabase,
  request,
  requestId,
  actorId,
  body,
}: {
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server-client").createSupabaseServerClient>>;
  request: AssetRequest;
  requestId: string;
  actorId: string;
  body: Record<string, unknown> | null;
}) {
  const { data: asset, error: assetError } = await supabase
    .from("assets")
    .insert({
      asset_name: request.requested_asset_name || "Purchased asset",
      category: request.category || "Other",
      expiration_date: optionalString(body?.expirationDate) || optionalString(body?.expiration_date),
      purchase_cost: Number(body?.purchaseCost ?? body?.purchase_cost) || request.estimated_cost || null,
      serial: optionalString(body?.serial),
      status: "ready to deploy",
      total_count: 1,
    })
    .select("*")
    .single();

  if (assetError) return responseError(assetError.message, 500);

  const { data: updated, error } = await supabase
    .from("asset_requests")
    .update({
      status: "approved",
      asset_id: asset.asset_id,
      manager_note: optionalString(body?.note),
      updated_at: new Date().toISOString(),
    })
    .eq("request_id", requestId)
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "approve_purchase",
    actorId,
    targetUserId: request.requester_id,
    assetId: asset.asset_id,
    requestId,
    note: body?.note as string || "Approved purchase and created inventory item.",
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(updated);
}
