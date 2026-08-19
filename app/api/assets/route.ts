import { NextResponse } from "next/server";
import { isStaff, logHistory, requireUser, responseError } from "@/lib/api/auth";

export async function GET(req: Request) {
  const { supabase, error: authError } = await requireUser();
  if (authError) return authError;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const category = url.searchParams.get("category");
  let query = supabase
    .from("assets")
    .select("*")
    .order("asset_name", { ascending: true });

  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category", category);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data || []);
}

export async function POST(req: Request) {
  const { supabase, user, role, error: authError } = await requireUser();
  if (authError) return authError;

  if (!isStaff(role)) {
    return responseError("Only managers can create inventory items.", 403);
  }

  const body = await req.json().catch(() => null);
  const assetName = String(body?.assetName || body?.asset_name || "").trim();

  if (!assetName) {
    return responseError("assetName is required.", 400);
  }

  const { data: asset, error } = await supabase
    .from("assets")
    .insert({
      asset_name: assetName,
      category: String(body?.category || "Other"),
      expiration_date: body?.expirationDate || body?.expiration_date || null,
      purchase_cost: Number(body?.purchaseCost ?? body?.purchase_cost) || null,
      serial: body?.serial || null,
      status: "ready to deploy",
      total_count: 1,
    })
    .select("*")
    .single();

  if (error) return responseError(error.message, 500);

  const historyError = await logHistory({
    supabase,
    action: "create_asset",
    actorId: user!.id,
    assetId: asset.asset_id,
    note: `Created inventory item ${assetName}.`,
  });
  if (historyError) return responseError(historyError, 500);

  return NextResponse.json(asset, { status: 201 });
}
