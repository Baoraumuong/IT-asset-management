import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
import type { Tables } from "@/database.types";

export type Role = "user" | "admin" | "manager";
export type AssetStatus = "deployed" | "ready to deploy" | "out for repair" | "out for diagnostics";

type Profile = Tables<"users">;

export const assetStatusOptions: AssetStatus[] = [
  "deployed",
  "ready to deploy",
  "out for repair",
  "out for diagnostics",
];

export function normalizeRole(role?: string | null): Role {
  const value = role?.toLowerCase();
  if (value === "admin" || value === "manager") return value;
  return "user";
}

export function isStaff(role: Role) {
  return role === "admin" || role === "manager";
}

export function isRole(value: unknown): value is Role {
  return value === "user" || value === "admin" || value === "manager";
}

export function isAssetStatus(value: unknown): value is AssetStatus {
  return typeof value === "string" && assetStatusOptions.includes(value as AssetStatus);
}

function isInitialManager(email?: string | null) {
  const initialManagerEmail = process.env.INITIAL_MANAGER_EMAIL?.trim().toLowerCase();

  return Boolean(
    initialManagerEmail && email?.trim().toLowerCase() === initialManagerEmail
  );
}

export async function getProfile() {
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

export function responseError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireUser() {
  const context = await getProfile();

  if (!context.user || !context.profile) {
    return {
      ...context,
      error: responseError("You must be signed in.", 401),
    };
  }

  return { ...context, error: null };
}

export async function logHistory({
  supabase,
  action,
  actorId,
  targetUserId,
  assetId,
  requestId,
  note,
}: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  action: string;
  actorId: string;
  targetUserId?: string | null;
  assetId?: string | null;
  requestId?: string | null;
  note?: string | null;
}) {
  const { error } = await supabase.from("asset_history").insert({
    action,
    actor_id: actorId,
    target_user_id: targetUserId || null,
    asset_id: assetId || null,
    request_id: requestId || null,
    note: note || null,
  });

  if (error) {
    return error.message;
  }

  return null;
}
