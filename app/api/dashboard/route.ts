import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
import type { Tables } from "@/database.types";

type Role = "user" | "admin" | "manager";
type AssetStatus = "deployed" | "ready to deploy" | "out for repair" | "out for diagnostics";

type Profile = Tables<"users">;
type Asset = Tables<"assets">;
const assetStatusOptions: AssetStatus[] = [
  "deployed",
  "ready to deploy",
  "out for repair",
  "out for diagnostics",
];

function normalizeRole(role?: string | null): Role {
  const value = role?.toLowerCase();
  if (value === "admin" || value === "manager") return value;
  return "user";
}

function isStaff(role: Role) {
  return role === "admin" || role === "manager";
}

function isRole(value: unknown): value is Role {
  return value === "user" || value === "admin" || value === "manager";
}

function isAssetStatus(value: unknown): value is AssetStatus {
  return typeof value === "string" && assetStatusOptions.includes(value as AssetStatus);
}

function isInitialManager(email?: string | null) {
  const initialManagerEmail = process.env.INITIAL_MANAGER_EMAIL?.trim().toLowerCase();

  return Boolean(
    initialManagerEmail && email?.trim().toLowerCase() === initialManagerEmail
  );
}

async function getProfile() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, profile: null, role: "user" as Role };
  }

  const shouldGrantManager = isInitialManager(user.email);
  const defaultRole: Role = shouldGrantManager ? "manager" : "user";

  const { data: existingProfile } = await supabase
    .from("users")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingProfile) {
    if (shouldGrantManager && normalizeRole(existingProfile.role) !== "manager") {
      const { data: promotedProfile } = await supabase
        .from("users")
        .update({ role: "manager" })
        .eq("user_id", user.id)
        .select("*")
        .single();

      if (promotedProfile) {
        return {
          supabase,
          user,
          profile: promotedProfile,
          role: "manager" as Role,
        };
      }
    }

    return {
      supabase,
      user,
      profile: existingProfile,
      role: normalizeRole(existingProfile?.role),
    };
  }

  const userName =
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "User";

  const { data: createdProfile } = await supabase
    .from("users")
    .insert({
      user_id: user.id,
      user_name: userName,
      role: defaultRole,
    })
    .select("*")
    .single();

  return {
    supabase,
    user,
    profile:
      createdProfile ||
      ({
        user_id: user.id,
        user_name: userName,
        role: defaultRole,
        created_at: new Date().toISOString(),
      } satisfies Profile),
    role: normalizeRole(createdProfile?.role ?? defaultRole),
  };
}

function responseError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  const { supabase, user, profile, role } = await getProfile();

  if (!user || !profile) {
    return responseError("You must be signed in to view the dashboard.", 401);
  }

  const requestsQuery = supabase
    .from("asset_requests")
    .select("*")
    .order("created_at", { ascending: false });

  const checkoutsQuery = supabase
    .from("checkout_assets")
    .select("*")
    .order("checkout_ts", { ascending: false });

  const [assetsResult, requestsResult, checkoutsResult, usersResult] =
    await Promise.all([
      supabase.from("assets").select("*").order("asset_name", { ascending: true }),
      isStaff(role)
        ? requestsQuery
        : requestsQuery.eq("requester_id", user.id),
      isStaff(role)
        ? checkoutsQuery
        : checkoutsQuery.eq("checked_out_to", user.id),
      isStaff(role)
        ? supabase.from("users").select("*").order("user_name", { ascending: true })
        : Promise.resolve({ data: [profile], error: null }),
    ]);

  const firstError =
    assetsResult.error ||
    requestsResult.error ||
    checkoutsResult.error ||
    usersResult.error;

  if (firstError) {
    return responseError(firstError.message, 500);
  }

  return NextResponse.json({
    profile,
    role,
    assets: assetsResult.data || [],
    requests: requestsResult.data || [],
    checkouts: checkoutsResult.data || [],
    users: usersResult.data || [],
  });
}

export async function POST(req: Request) {
  const { supabase, user, role } = await getProfile();

  if (!user) {
    return responseError("You must be signed in to use the dashboard.", 401);
  }

  const body = await req.json().catch(() => null);
  const action = body?.action;
  const now = new Date().toISOString();

  // make a request for a new resource
  if (action === "request_new_resource") {
    const { error } = await supabase.from("asset_requests").insert({
      request_type: "new_resource",
      status: "pending_admin",
      requester_id: user.id,
      requested_asset_name: body.assetName,
      category: body.category,
      reason: body.reason,
      estimated_cost: Number(body.estimatedCost) || null,
      updated_at: now,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }
  // make a request for an available item
  if (action === "request_available_asset") {
    const assetId = String(body.assetId || "");
    const { data: asset, error: assetError } = await supabase
      .from("assets")
      .select("*")
      .eq("asset_id", assetId)
      .single();

    if (assetError || !asset) {
      return responseError(assetError?.message || "Selected item not found.", 404);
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

    const { error } = await supabase.from("asset_requests").insert({
      request_type: "new_resource",
      status: "pending_admin",
      requester_id: user.id,
      asset_id: assetId,
      requested_asset_name: asset.asset_name,
      category: asset.category,
      estimated_cost: asset.purchase_cost || null,
      reason: body.reason || "Requested available inventory item.",
      updated_at: now,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }
  //return an item
  if (action === "request_check_in") {
    const assetId = String(body.assetId || "");
    const { data: checkout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .eq("checked_out_to", user.id)
      .maybeSingle();

    if (!checkout) return responseError("This item is not checked out to you.", 403);

    const { error } = await supabase.from("asset_requests").insert({
      request_type: "check_in",
      status: "pending_admin",
      requester_id: user.id,
      asset_id: assetId,
      reason: body.reason,
      updated_at: now,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }
  //report broken
  if (action === "report_broken") {
    const assetId = String(body.assetId || "");
    const { data: asset } = await supabase
      .from("assets")
      .select("*")
      .eq("asset_id", assetId)
      .maybeSingle();

    const { data: checkout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .eq("checked_out_to", user.id)
      .maybeSingle();

    if (!checkout) return responseError("This item is not checked out to you.", 403);

    const { error: assetError } = await supabase
      .from("assets")
      .update({ status: "out for repair" })
      .eq("asset_id", assetId);

    if (assetError) return responseError(assetError.message, 500);

    const { error } = await supabase.from("asset_requests").insert({
      request_type: "replace_broken",
      status: "pending_admin",
      requester_id: user.id,
      asset_id: assetId,
      requested_asset_name: asset?.asset_name ? `${asset.asset_name} replacement` : null,
      category: asset?.category || null,
      reason: body.reason,
      updated_at: now,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "report_lost") {
    const assetId = String(body.assetId || "");
    const { data: asset } = await supabase
      .from("assets")
      .select("*")
      .eq("asset_id", assetId)
      .maybeSingle();

    const { data: checkout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .eq("checked_out_to", user.id)
      .maybeSingle();

    if (!checkout) return responseError("This item is not checked out to you.", 403);

    const { error: assetError } = await supabase
      .from("assets")
      .update({ status: "out for diagnostics" })
      .eq("asset_id", assetId);

    if (assetError) return responseError(assetError.message, 500);

    const { error } = await supabase.from("asset_requests").insert({
      request_type: "replace_broken",
      status: "pending_admin",
      requester_id: user.id,
      asset_id: assetId,
      requested_asset_name: asset?.asset_name ? `${asset.asset_name} replacement` : null,
      category: asset?.category || null,
      reason: body.reason,
      updated_at: now,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "accept_request") {
    if (role !== "admin") {
      return responseError("Only admins can accept inventory requests.", 403);
    }

    const requestId = String(body.requestId || "");
    const assetId = String(body.assetId || "");

    if (!requestId || !assetId) {
      return responseError("Choose a request and an available item.", 400);
    }

    const { data: request, error: requestError } = await supabase
      .from("asset_requests")
      .select("*")
      .eq("request_id", requestId)
      .single();

    if (requestError || !request) {
      return responseError(requestError?.message || "Request not found.", 404);
    }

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
      return responseError(assetError?.message || "Selected item not found.", 404);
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
      return responseError("Selected item is already checked out.", 409);
    }

    const { error: checkoutError } = await supabase.from("checkout_assets").insert({
      asset_id: assetId,
      checked_out_to: request.requester_id,
      note: body.note || null,
    });

    if (checkoutError) return responseError(checkoutError.message, 500);

    const { error: deployError } = await supabase
      .from("assets")
      .update({ status: "deployed" })
      .eq("asset_id", assetId);

    if (deployError) return responseError(deployError.message, 500);

    const { error } = await supabase
      .from("asset_requests")
      .update({
        status: "fulfilled",
        asset_id: assetId,
        admin_note: body.note || null,
        updated_at: now,
      })
      .eq("request_id", requestId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "assign_asset") {
    const assetId = String(body.assetId || "");
    const userId = String(body.userId || "");

    const { data: existingCheckout } = await supabase
      .from("checkout_assets")
      .select("checkout_id")
      .eq("asset_id", assetId)
      .maybeSingle();

    if (existingCheckout) {
      return responseError("This item is already checked out.", 409);
    }

    const { error: checkoutError } = await supabase.from("checkout_assets").insert({
      asset_id: assetId,
      checked_out_to: userId,
      note: body.note || null,
    });

    if (checkoutError) return responseError(checkoutError.message, 500);

    const { error: assetError } = await supabase
      .from("assets")
      .update({ status: "deployed" })
      .eq("asset_id", assetId);

    if (assetError) return responseError(assetError.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "complete_check_in") {
    const requestId = String(body.requestId || "");
    const { data: request, error: requestError } = await supabase
      .from("asset_requests")
      .select("*")
      .eq("request_id", requestId)
      .single();

    if (requestError || !request?.asset_id) {
      return responseError(requestError?.message || "Request has no asset.", 400);
    }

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

    const { error } = await supabase
      .from("asset_requests")
      .update({ status: "completed", admin_note: body.note || null, updated_at: now })
      .eq("request_id", requestId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "check_in_asset") {
    if (role !== "admin") {
      return responseError("Only admins can check in inventory items.", 403);
    }

    const assetId = String(body.assetId || "");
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
    return NextResponse.json({ success: true });
  }

  if (action === "update_asset_status") {
    if (role !== "admin") {
      return responseError("Only admins can update inventory status.", 403);
    }

    const assetId = String(body.assetId || "");
    const status = body.status;

    if (!assetId || !isAssetStatus(status)) {
      return responseError("Choose an item and a valid inventory status.", 400);
    }

    if (status !== "deployed") {
      const { error: checkoutError } = await supabase
        .from("checkout_assets")
        .delete()
        .eq("asset_id", assetId);

      if (checkoutError) return responseError(checkoutError.message, 500);
    }

    const { error } = await supabase
      .from("assets")
      .update({ status })
      .eq("asset_id", assetId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "reject_request") {
    const { error } = await supabase
      .from("asset_requests")
      .update({ status: "rejected", admin_note: body.note || null, updated_at: now })
      .eq("request_id", String(body.requestId || ""));

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "pass_purchase_request") {
    const { error } = await supabase
      .from("asset_requests")
      .update({
        status: "pending_manager",
        admin_note: body.note || "Inventory unavailable; requesting purchase approval.",
        estimated_cost: Number(body.estimatedCost) || null,
        updated_at: now,
      })
      .eq("request_id", String(body.requestId || ""));

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (role !== "manager") {
    return responseError("Only managers can perform this action.", 403);
  }

  if (action === "assign_role") {
    const userId = String(body.userId || "");
    const nextRole = body.role;

    if (!userId || !isRole(nextRole)) {
      return responseError("Choose a user and a valid role.", 400);
    }

    if (userId === user.id) {
      return responseError("Managers cannot change their own role.", 403);
    }

    const { error } = await supabase
      .from("users")
      .update({ role: nextRole })
      .eq("user_id", userId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "approve_purchase") {
    const requestId = String(body.requestId || "");
    const { data: request, error: requestError } = await supabase
      .from("asset_requests")
      .select("*")
      .eq("request_id", requestId)
      .single();

    if (requestError || !request) {
      return responseError(requestError?.message || "Purchase request not found.", 404);
    }

    const { data: asset, error: assetError } = await supabase
      .from("assets")
      .insert({
        asset_name: request.requested_asset_name || "Purchased asset",
        category: request.category || "Other",
        expiration_date: body.expirationDate || null,
        purchase_cost: Number(body.purchaseCost) || request.estimated_cost || null,
        serial: body.serial || null,
        status: "ready to deploy",
        total_count: 1,
      })
      .select("*")
      .single();

    if (assetError) return responseError(assetError.message, 500);

    const { error } = await supabase
      .from("asset_requests")
      .update({
        status: "approved",
        asset_id: (asset as Asset).asset_id,
        manager_note: body.note || null,
        updated_at: now,
      })
      .eq("request_id", requestId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "create_asset") {
    const assetName = String(body.assetName || "").trim();

    if (!assetName) {
      return responseError("Item name is required.", 400);
    }

    const { error } = await supabase.from("assets").insert({
      asset_name: assetName,
      category: String(body.category || "Other"),
      expiration_date: body.expirationDate || null,
      purchase_cost: Number(body.purchaseCost) || null,
      serial: body.serial || null,
      status: "ready to deploy",
      total_count: 1,
    });

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (action === "delete_asset") {
    const assetId = String(body.assetId || "");

    const { error } = await supabase
      .from("assets")
      .delete()
      .eq("asset_id", assetId);

    if (error) return responseError(error.message, 500);
    return NextResponse.json({ success: true });
  }

  return responseError("Unknown dashboard action.", 400);
}
