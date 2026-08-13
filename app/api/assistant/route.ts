import { createGoogle } from "@ai-sdk/google";
import { generateText, stepCountIs, tool } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";

type Role = "user" | "admin" | "manager";

const userActions = [
  "requestNewResource",
  "requestAvailableAsset",
  "requestCheckIn",
  "reportBroken",
  "reportLost",
] as const;
const adminActions = [
  "acceptRequest",
  "assignAsset",
  "completeCheckIn",
  "checkInAsset",
  "updateAssetStatus",
  "rejectRequest",
  "passPurchaseRequest",
] as const;
const managerActions = [
  "rejectRequest",
  "assignRole",
  "approvePurchase",
  "createAsset",
  "deleteAsset",
] as const;

function responseError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function toolsForRole(role: Role) {
  const allowed = new Set<string>([
    ...userActions,
    ...(role === "admin" ? adminActions : []),
    ...(role === "manager" ? managerActions : []),
  ]);

  const keepAllowed = <T extends Record<string, unknown>>(tools: T) =>
    Object.fromEntries(Object.entries(tools).filter(([name]) => allowed.has(name))) as Partial<T>;

  return keepAllowed({
    requestNewResource: tool({
      description: "Create a new asset/resource request for the signed-in user.",
      inputSchema: z.object({
        assetName: z.string().min(1),
        category: z.string().default("Other"),
        estimatedCost: z.number().optional(),
        reason: z.string().optional(),
      }),
      execute: ({ assetName, category, estimatedCost, reason }) => ({
        action: "request_new_resource",
        assetName,
        category,
        estimatedCost,
        reason,
      }),
    }),
    requestAvailableAsset: tool({
      description: "Request an available inventory asset by asset id.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        reason: z.string().optional(),
      }),
      execute: ({ assetId, reason }) => ({
        action: "request_available_asset",
        assetId,
        reason,
      }),
    }),
    requestCheckIn: tool({
      description: "Ask admin to check in an asset currently assigned to the signed-in user.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        reason: z.string().optional(),
      }),
      execute: ({ assetId, reason }) => ({
        action: "request_check_in",
        assetId,
        reason,
      }),
    }),
    reportBroken: tool({
      description: "Report a checked-out asset as broken and create a replacement request.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        reason: z.string().optional(),
      }),
      execute: ({ assetId, reason }) => ({
        action: "report_broken",
        assetId,
        reason,
      }),
    }),
    reportLost: tool({
      description: "Report a checked-out asset as lost and create a review/replacement request.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        reason: z.string().optional(),
      }),
      execute: ({ assetId, reason }) => ({
        action: "report_lost",
        assetId,
        reason,
      }),
    }),
    acceptRequest: tool({
      description: "Admin only: accept a pending request and assign an available asset.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        assetId: z.string().min(1),
        note: z.string().optional(),
      }),
      execute: ({ requestId, assetId, note }) => ({
        action: "accept_request",
        requestId,
        assetId,
        note,
      }),
    }),
    assignAsset: tool({
      description: "Admin only: check out an available asset directly to a user.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        userId: z.string().min(1),
        note: z.string().optional(),
      }),
      execute: ({ assetId, userId, note }) => ({
        action: "assign_asset",
        assetId,
        userId,
        note,
      }),
    }),
    completeCheckIn: tool({
      description: "Admin only: complete a pending check-in request.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        note: z.string().optional(),
      }),
      execute: ({ requestId, note }) => ({
        action: "complete_check_in",
        requestId,
        note,
      }),
    }),
    checkInAsset: tool({
      description: "Admin only: check in an asset directly.",
      inputSchema: z.object({ assetId: z.string().min(1) }),
      execute: ({ assetId }) => ({ action: "check_in_asset", assetId }),
    }),
    updateAssetStatus: tool({
      description: "Admin only: update an inventory asset status.",
      inputSchema: z.object({
        assetId: z.string().min(1),
        status: z.enum([
          "deployed",
          "ready to deploy",
          "out for repair",
          "out for diagnostics",
        ]),
      }),
      execute: ({ assetId, status }) => ({
        action: "update_asset_status",
        assetId,
        status,
      }),
    }),
    rejectRequest: tool({
      description: "Staff only: reject an asset request.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        note: z.string().optional(),
      }),
      execute: ({ requestId, note }) => ({
        action: "reject_request",
        requestId,
        note,
      }),
    }),
    passPurchaseRequest: tool({
      description: "Admin only: pass a request to manager for purchase approval.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        estimatedCost: z.number().optional(),
        note: z.string().optional(),
      }),
      execute: ({ requestId, estimatedCost, note }) => ({
        action: "pass_purchase_request",
        requestId,
        estimatedCost,
        note,
      }),
    }),
    assignRole: tool({
      description: "Manager only: assign a role to another user.",
      inputSchema: z.object({
        userId: z.string().min(1),
        role: z.enum(["user", "admin", "manager"]),
      }),
      execute: ({ userId, role }) => ({
        action: "assign_role",
        userId,
        role,
      }),
    }),
    approvePurchase: tool({
      description: "Manager only: approve a purchase request and create a ready asset.",
      inputSchema: z.object({
        requestId: z.string().min(1),
        purchaseCost: z.number().optional(),
        serial: z.string().optional(),
        expirationDate: z.string().optional(),
        note: z.string().optional(),
      }),
      execute: ({ requestId, purchaseCost, serial, expirationDate, note }) => ({
        action: "approve_purchase",
        requestId,
        purchaseCost,
        serial,
        expirationDate,
        note,
      }),
    }),
    createAsset: tool({
      description: "Manager only: create a new inventory asset. Use expirationDate for licenses.",
      inputSchema: z.object({
        assetName: z.string().min(1),
        category: z.string().default("Other"),
        serial: z.string().optional(),
        expirationDate: z.string().optional(),
        purchaseCost: z.number().optional(),
      }),
      execute: ({ assetName, category, serial, expirationDate, purchaseCost }) => ({
        action: "create_asset",
        assetName,
        category,
        serial,
        expirationDate,
        purchaseCost,
      }),
    }),
    deleteAsset: tool({
      description: "Manager only: delete an inventory asset by asset id.",
      inputSchema: z.object({ assetId: z.string().min(1) }),
      execute: ({ assetId }) => ({ action: "delete_asset", assetId }),
    }),
  });
}

async function fetchDashboard(req: Request) {
  return fetch(new URL("/api/dashboard", req.url), {
    headers: { cookie: req.headers.get("cookie") || "" },
  });
}

async function callRestApi(
  req: Request,
  path: string,
  {
    method = "POST",
    body,
  }: {
    method?: "POST" | "PATCH" | "DELETE";
    body?: Record<string, unknown>;
  } = {}
) {
  const res = await fetch(new URL(path, req.url), {
    method,
    headers: {
      "Content-Type": "application/json",
      cookie: req.headers.get("cookie") || "",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(json.error || "Dashboard action failed.");
  }

  return json;
}

function pathId(value: unknown) {
  return encodeURIComponent(String(value || ""));
}

async function postDashboardAction(req: Request, payload: Record<string, unknown>) {
  const action = payload.action;

  if (action === "request_new_resource") {
    return callRestApi(req, "/api/asset-requests", {
      body: {
        requestType: "new_resource",
        assetName: payload.assetName,
        category: payload.category,
        estimatedCost: payload.estimatedCost,
        reason: payload.reason,
      },
    });
  }

  if (action === "request_available_asset") {
    return callRestApi(req, "/api/asset-requests", {
      body: {
        requestType: "new_resource",
        assetId: payload.assetId,
        reason: payload.reason,
      },
    });
  }

  if (action === "request_check_in") {
    return callRestApi(req, "/api/asset-requests", {
      body: {
        requestType: "check_in",
        assetId: payload.assetId,
        reason: payload.reason,
      },
    });
  }

  if (action === "report_broken" || action === "report_lost") {
    return callRestApi(req, `/api/assets/${pathId(payload.assetId)}/reports`, {
      body: {
        reportType: action === "report_broken" ? "broken" : "lost",
        reason: payload.reason,
      },
    });
  }

  if (action === "assign_asset") {
    return callRestApi(req, "/api/checkouts", {
      body: {
        assetId: payload.assetId,
        userId: payload.userId,
        note: payload.note,
      },
    });
  }

  if (action === "accept_request") {
    return callRestApi(req, `/api/asset-requests/${pathId(payload.requestId)}`, {
      method: "PATCH",
      body: {
        status: "fulfilled",
        assetId: payload.assetId,
        note: payload.note,
      },
    });
  }

  if (action === "complete_check_in") {
    return callRestApi(req, `/api/asset-requests/${pathId(payload.requestId)}`, {
      method: "PATCH",
      body: { status: "completed", note: payload.note },
    });
  }

  if (action === "check_in_asset") {
    return callRestApi(req, `/api/assets/${pathId(payload.assetId)}/checkout`, {
      method: "DELETE",
    });
  }

  if (action === "update_asset_status") {
    return callRestApi(req, `/api/assets/${pathId(payload.assetId)}`, {
      method: "PATCH",
      body: { status: payload.status },
    });
  }

  if (action === "reject_request") {
    return callRestApi(req, `/api/asset-requests/${pathId(payload.requestId)}`, {
      method: "PATCH",
      body: { status: "rejected", note: payload.note },
    });
  }

  if (action === "pass_purchase_request") {
    return callRestApi(req, `/api/asset-requests/${pathId(payload.requestId)}`, {
      method: "PATCH",
      body: {
        status: "pending_manager",
        estimatedCost: payload.estimatedCost,
        note: payload.note,
      },
    });
  }

  if (action === "assign_role") {
    return callRestApi(req, `/api/users/${pathId(payload.userId)}/role`, {
      method: "PATCH",
      body: { role: payload.role },
    });
  }

  if (action === "approve_purchase") {
    return callRestApi(req, `/api/asset-requests/${pathId(payload.requestId)}`, {
      method: "PATCH",
      body: {
        status: "approved",
        purchaseCost: payload.purchaseCost,
        serial: payload.serial,
        expirationDate: payload.expirationDate,
        note: payload.note,
      },
    });
  }

  if (action === "create_asset") {
    return callRestApi(req, "/api/assets", {
      body: {
        assetName: payload.assetName,
        category: payload.category,
        serial: payload.serial,
        expirationDate: payload.expirationDate,
        purchaseCost: payload.purchaseCost,
      },
    });
  }

  if (action === "delete_asset") {
    return callRestApi(req, `/api/assets/${pathId(payload.assetId)}`, {
      method: "DELETE",
    });
  }

  throw new Error("Unknown dashboard action.");
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const prompt = String(body?.prompt || "").trim();

  if (!prompt) {
    return responseError("Ask for an inventory action to automate.", 400);
  }

  const dashboardRes = await fetchDashboard(req);
  const dashboard = await dashboardRes.json().catch(() => null);

  if (!dashboardRes.ok || !dashboard) {
    return responseError(dashboard?.error || "You must be signed in to use assistant tools.", 401);
  }

  const role = dashboard.role as Role;
  const google = createGoogle({ apiKey: process.env.GEMINI_API_KEY?.trim() });
  const pendingActions: Record<string, unknown>[] = [];
  const roleTools = Object.fromEntries(
    Object.entries(toolsForRole(role)).map(([name, item]) => [
      name,
      {
        ...item,
        execute: async (input: unknown) => {
          const payload = await item.execute?.(input as never, {} as never);
          if (!payload || typeof payload !== "object") return { skipped: true };
          pendingActions.push(payload as Record<string, unknown>);
          return postDashboardAction(req, payload as Record<string, unknown>);
        },
      },
    ])
  );

  const result = await generateText({
    model: google("gemini-3.5-flash-lite"),
    stopWhen: stepCountIs(5), //force to stop after 5 steps to avoid infinite loops
    tools: roleTools,
    system: [
      "You are an IT asset management automation assistant.",
      `The signed-in user's role is ${role}.`,
      "Only use the tools available to this role. Never claim an action succeeded unless a tool returned success.",
      "For licenses or subscriptions, preserve an expirationDate in YYYY-MM-DD format when the user provides one.",
      "If IDs are needed and not supplied, ask the user to provide the exact asset, request, or user ID.",
    ].join(" "),
    prompt,
  });

  return NextResponse.json({
    message: result.text,
    role,
    actions: pendingActions,
  });
}
