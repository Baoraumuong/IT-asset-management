import { NextResponse } from "next/server";
import { logHistory, requireUser, responseError } from "@/lib/api/auth";

type Context = {
  params: Promise<{ assetId: string }>;
};

export async function POST(req: Request, context: Context) {
  const { supabase, user, error: authError } = await requireUser();
  if (authError) return authError;

  const { assetId } = await context.params;
  const body = await req.json().catch(() => null);
  const reportType = String(body?.reportType || body?.type || "");

  if (reportType !== "broken" && reportType !== "lost") {
    return responseError("reportType must be 'broken' or 'lost'.", 400);
  }

  const { data: asset } = await supabase
    .from("assets")
    .select("*")
    .eq("asset_id", assetId)
    .maybeSingle();

  const { data: checkout } = await supabase
    .from("checkout_assets")
    .select("checkout_id")
    .eq("asset_id", assetId)
    .eq("checked_out_to", user!.id)
    .maybeSingle();

  if (!checkout) return responseError("This item is not checked out to you.", 403);

  const nextStatus = reportType === "broken" ? "out for repair" : "out for diagnostics";
  const { error: assetError } = await supabase
    .from("assets")
    .update({ status: nextStatus })
    .eq("asset_id", assetId);

  if (assetError) return responseError(assetError.message, 500);

  const { data: request, error } = await supabase
    .from("asset_requests")
    .insert({
      request_type: "replace_broken",
      status: "pending_manager",
      requester_id: user!.id,
      asset_id: assetId,
      requested_asset_name: asset?.asset_name ? `${asset.asset_name} replacement` : null,
      category: asset?.category || null,
      reason: body?.reason || null,
    })
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: reportType === "broken" ? "report_broken" : "report_lost",
    actorId: user!.id,
    targetUserId: user!.id,
    assetId,
    requestId: request.request_id,
    note: body?.reason || `Reported item as ${reportType}.`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(request, { status: 201 });
}
