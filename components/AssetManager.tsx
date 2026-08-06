"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { Tables } from "@/database.types";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser-client";

type Asset = Tables<"assets">;
type AssetRequest = Tables<"asset_requests">;
type Checkout = Tables<"checkout_assets">;
type Profile = Tables<"users">;
type Role = "user" | "admin" | "manager";
type AssetStatus = "deployed" | "ready to deploy" | "out for repair" | "out for diagnostics";
type DashboardView =
  | "new_request"
  | "checked_out"
  | "request_history"
  | "admin_queue"
  | "purchase_approvals"
  | "role_assignments"
  | "inventory";

type DashboardData = {
  profile: Profile;
  role: Role;
  assets: Asset[];
  requests: AssetRequest[];
  checkouts: Checkout[];
  users: Profile[];
};

const categories = ["Laptop", "Desktop", "Software", "Network", "Accessories", "Mobile", "Other"];
const requestTypes = {
  new_resource: "New resource",
  check_in: "Check in",
  replace_broken: "Broken item",
  purchase: "Purchase",
} as Record<string, string>;
const roleOptions: Role[] = ["user", "admin", "manager"];
const assetStatusOptions: AssetStatus[] = [
  "deployed",
  "ready to deploy",
  "out for repair",
  "out for diagnostics",
];
const roleNavItems: Record<Role, { id: DashboardView; label: string }[]> = {
  user: [
    { id: "checked_out", label: "My assets" },
    { id: "new_request", label: "New Request" },
    { id: "request_history", label: "History" },
  ],
  admin: [
    { id: "inventory", label: "Inventory" },
    { id: "admin_queue", label: "Request Queue" },
  ],
  manager: [
    { id: "inventory", label: "Inventory" },
    { id: "purchase_approvals", label: "Purchases" },
    { id: "role_assignments", label: "Users" },
  ],
};

const statusStyles: Record<string, string> = {
  pending_admin: "bg-amber-50 text-amber-700 ring-amber-200",
  pending_manager: "bg-violet-50 text-violet-700 ring-violet-200",
  approved: "bg-sky-50 text-sky-700 ring-sky-200",
  fulfilled: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
  deployed: "bg-sky-50 text-sky-700 ring-sky-200",
  "ready to deploy": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "out for repair": "bg-rose-50 text-rose-700 ring-rose-200",
  "out for diagnostics": "bg-amber-50 text-amber-700 ring-amber-200",
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  checked_out: "bg-sky-50 text-sky-700 ring-sky-200",
  broken: "bg-rose-50 text-rose-700 ring-rose-200",
};

const emptyNewRequest = {
  assetName: "",
  category: "Laptop",
  estimatedCost: "",
  reason: "",
};

const emptyNewAsset = {
  assetName: "",
  category: "Laptop",
  expirationDate: "",
  serial: "",
  purchaseCost: "",
};

function currency(value?: number | null) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function timestamp(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function dateOnly(value?: string | null) {
  if (!value) return "-";

  return new Intl.DateTimeFormat("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function itemId(value: string) {
  return value.slice(0, 8);
}

function prettyStatus(status: string) {
  return status.replaceAll("_", " ");
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${
        statusStyles[status] || "bg-zinc-50 text-zinc-700 ring-zinc-200"
      }`}
    >
      {prettyStatus(status)}
    </span>
  );
}

export default function AssetManager() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [activeView, setActiveView] = useState<DashboardView>("new_request");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [requestForm, setRequestForm] = useState(emptyNewRequest);
  const [newAssetForm, setNewAssetForm] = useState(emptyNewAsset);
  const [historyStatus, setHistoryStatus] = useState("All");
  const [adminFilter, setAdminFilter] = useState({ category: "All", status: "All", maxCost: "" });
  const [assetAssignments, setAssetAssignments] = useState<Record<string, string>>({});
  const [requestAssetAssignments, setRequestAssetAssignments] = useState<Record<string, string>>({});
  const [managerCosts, setManagerCosts] = useState<Record<string, string>>({});
  const [requestCosts, setRequestCosts] = useState<Record<string, string>>({});
  const [roleAssignments, setRoleAssignments] = useState<Record<string, Role>>({});
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [assistantReply, setAssistantReply] = useState("");
  const [assistantLoading, setAssistantLoading] = useState(false);

  async function loadDashboard() {
    setError("");
    const res = await fetch("/api/dashboard");
    const json = await res.json();

    if (!res.ok) {
      setError(json.error || "Unable to load dashboard.");
      setLoading(false);
      return;
    }

    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    fetch("/api/dashboard")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Unable to load dashboard.");
        } else {
          setData(json);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function runAction(payload: Record<string, unknown>) {
    setSaving(true);
    setError("");

    const res = await fetch("/api/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(json.error || "Action failed.");
      setSaving(false);
      return false;
    }

    await loadDashboard();
    setSaving(false);
    return true;
  }

  async function handleLogout() {
    setLoggingOut(true);
    setError("");

    const supabase = getSupabaseBrowserClient();
    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setError(signOutError.message);
      setLoggingOut(false);
      return;
    }

    window.location.assign("/");
  }

  async function runAssistant(event: React.FormEvent) {
    event.preventDefault();
    if (!assistantPrompt.trim()) return;

    setAssistantLoading(true);
    setAssistantReply("");
    setError("");

    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: assistantPrompt }),
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(json.error || "Assistant action failed.");
      setAssistantLoading(false);
      return;
    }

    setAssistantReply(json.message || "Done.");
    setAssistantPrompt("");
    await loadDashboard();
    setAssistantLoading(false);
  }

  const lookups = useMemo(() => {
    const assetById = new Map<string, Asset>();
    const userById = new Map<string, Profile>();
    const checkedOutAssetIds = new Set<string>();

    data?.assets.forEach((asset) => assetById.set(asset.asset_id, asset));
    data?.users.forEach((user) => userById.set(user.user_id, user));
    data?.checkouts.forEach((checkout) => checkedOutAssetIds.add(checkout.asset_id));

    return { assetById, userById, checkedOutAssetIds };
  }, [data]);

  const availableAssets = useMemo(() => {
    if (!data) return [];
    return data.assets.filter(
      (asset) =>
        asset.status === "ready to deploy" &&
        !lookups.checkedOutAssetIds.has(asset.asset_id)
    );
  }, [data, lookups.checkedOutAssetIds]);

  const filteredRequests = useMemo(() => {
    if (!data) return [];

    return data.requests.filter((request) => {
      const asset = request.asset_id ? lookups.assetById.get(request.asset_id) : null;
      const category = request.category || asset?.category || "";
      const cost = request.estimated_cost || asset?.purchase_cost || 0;
      const categoryOk = adminFilter.category === "All" || category === adminFilter.category;
      const statusOk = adminFilter.status === "All" || request.status === adminFilter.status;
      const costOk = adminFilter.maxCost === "" || cost <= Number(adminFilter.maxCost);

      return categoryOk && statusOk && costOk;
    });
  }, [adminFilter, data, lookups.assetById]);

  if (loading) {
    return <div className="rounded-md border border-zinc-200 bg-white p-6 text-zinc-500">Loading dashboard...</div>;
  }

  if (!data) {
    return (
      <div className="rounded-md border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || "Dashboard data is unavailable."}
      </div>
    );
  }

  const myCheckouts = data.checkouts.filter(
    (checkout) => checkout.checked_out_to === data.profile.user_id
  );
  const myRequests =
    historyStatus === "All"
      ? data.requests
      : data.requests.filter((request) => request.status === historyStatus);
  const pendingAdminRequests = filteredRequests.filter(
    (request) => request.status === "pending_admin"
  );
  const pendingManagerRequests = filteredRequests.filter(
    (request) => request.status === "pending_manager"
  );
  const totalInventoryValue = data.assets.reduce(
    (total, asset) => total + (asset.purchase_cost || 0),
    0
  );
  const navItems = roleNavItems[data.role];
  const selectedView = navItems.some((item) => item.id === activeView)
    ? activeView
    : navItems[0].id;

  async function submitNewRequest(event: React.FormEvent) {
    event.preventDefault();
    if (!requestForm.assetName.trim()) return;

    const ok = await runAction({
      action: "request_new_resource",
      assetName: requestForm.assetName,
      category: requestForm.category,
      estimatedCost: requestForm.estimatedCost,
      reason: requestForm.reason,
    });

    if (ok) setRequestForm(emptyNewRequest);
  }

  async function submitNewAsset(event: React.FormEvent) {
    event.preventDefault();
    if (!newAssetForm.assetName.trim()) return;

    const ok = await runAction({
      action: "create_asset",
      assetName: newAssetForm.assetName,
      category: newAssetForm.category,
      expirationDate: newAssetForm.expirationDate,
      serial: newAssetForm.serial,
      purchaseCost: newAssetForm.purchaseCost,
    });

    if (ok) setNewAssetForm(emptyNewAsset);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-6 border-b border-zinc-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
            Procurement Dashboard
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-zinc-950">IT Asset Management</h1>
        </div>
        <section className="flex flex-wrap items-center gap-6 sm:gap-8 lg:justify-end">
          {[
            ["Welcome", data.profile.user_name],
            ["Role", data.role],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <span className="text-xs text-zinc-500">{label}</span>
              <span className="truncate text-sm font-medium text-zinc-900 capitalize">
                {value}
              </span>
            </div>
          ))}
        </section>
      </header>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <DashboardNav
        activeView={selectedView}
        disabled={loggingOut}
        items={navItems}
        onLogout={handleLogout}
        onSelect={setActiveView}
      />

      <AssistantPanel
        loading={assistantLoading}
        onPromptChange={setAssistantPrompt}
        onSubmit={runAssistant}
        prompt={assistantPrompt}
        reply={assistantReply}
        role={data.role}
      />

      {data.role === "user" ? (
        <UserDashboard
          activeView={selectedView}
          assetsById={lookups.assetById}
          availableAssets={availableAssets}
          historyStatus={historyStatus}
          myCheckouts={myCheckouts}
          myRequests={myRequests}
          onHistoryStatusChange={setHistoryStatus}
          onRequestAvailableAsset={(assetId) => runAction({ action: "request_available_asset", assetId })}
          onRequestCheckIn={(assetId) => runAction({ action: "request_check_in", assetId })}
          onReportBroken={(assetId) =>
            runAction({
              action: "report_broken",
              assetId,
              reason: "Item marked broken by user; replacement requested.",
            })
          }
          onReportLost={(assetId) =>
            runAction({
              action: "report_lost",
              assetId,
              reason: "Item reported lost by user; replacement or retirement review requested.",
            })
          }
          onSubmitNewRequest={submitNewRequest}
          requestForm={requestForm}
          saving={saving}
          setRequestForm={setRequestForm}
        />
      ) : null}

      {data.role === "admin" ? (
        <AdminDashboard
          activeView={selectedView}
          adminFilter={adminFilter}
          assetAssignments={assetAssignments}
          assets={data.assets}
          assetsById={lookups.assetById}
          availableAssets={availableAssets}
          checkouts={data.checkouts}
          filteredRequests={filteredRequests}
          onAssignAsset={(assetId) =>
            runAction({
              action: "assign_asset",
              assetId,
              userId: assetAssignments[assetId],
              note: "Checked out from inventory.",
            })
          }
          onAcceptRequest={(requestId) =>
            runAction({
              action: "accept_request",
              requestId,
              assetId: requestAssetAssignments[requestId],
              note: "Accepted and assigned from inventory.",
            })
          }
          onCheckInAsset={(assetId) => runAction({ action: "check_in_asset", assetId })}
          onCompleteCheckIn={(requestId) => runAction({ action: "complete_check_in", requestId })}
          onPassPurchase={(request) =>
            runAction({
              action: "pass_purchase_request",
              requestId: request.request_id,
              estimatedCost: requestCosts[request.request_id] || request.estimated_cost,
            })
          }
          onReject={(requestId) => runAction({ action: "reject_request", requestId })}
          onStatusChange={(assetId, status) =>
            runAction({ action: "update_asset_status", assetId, status })
          }
          pendingAdminRequests={pendingAdminRequests}
          requestAssetAssignments={requestAssetAssignments}
          requestCosts={requestCosts}
          saving={saving}
          setAdminFilter={setAdminFilter}
          setAssetAssignments={setAssetAssignments}
          setRequestAssetAssignments={setRequestAssetAssignments}
          setRequestCosts={setRequestCosts}
          totalInventoryValue={totalInventoryValue}
          users={data.users}
          usersById={lookups.userById}
        />
      ) : null}

      {data.role === "manager" ? (
        <ManagerDashboard
          activeView={selectedView}
          assets={data.assets}
          assetsById={lookups.assetById}
          checkouts={data.checkouts}
          managerCosts={managerCosts}
          newAssetForm={newAssetForm}
          onApprovePurchase={(request) =>
            runAction({
              action: "approve_purchase",
              requestId: request.request_id,
              purchaseCost: managerCosts[request.request_id] || request.estimated_cost,
            })
          }
          onReject={(requestId) => runAction({ action: "reject_request", requestId })}
          onCreateAsset={submitNewAsset}
          onDeleteAsset={(assetId) => runAction({ action: "delete_asset", assetId })}
          onAssignRole={(userId, nextRole) =>
            runAction({
              action: "assign_role",
              userId,
              role: nextRole,
            })
          }
          pendingManagerRequests={pendingManagerRequests}
          profile={data.profile}
          roleAssignments={roleAssignments}
          saving={saving}
          setManagerCosts={setManagerCosts}
          setNewAssetForm={setNewAssetForm}
          setRoleAssignments={setRoleAssignments}
          totalInventoryValue={totalInventoryValue}
          users={data.users}
          usersById={lookups.userById}
        />
      ) : null}
    </div>
  );
}

function DashboardNav({
  activeView,
  disabled,
  items,
  onLogout,
  onSelect,
}: {
  activeView: DashboardView;
  disabled: boolean;
  items: { id: DashboardView; label: string }[];
  onLogout: () => void;
  onSelect: (view: DashboardView) => void;
}) {
  return (
    <nav className="sticky top-0 z-10 rounded-md border border-zinc-200 bg-white p-2 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 overflow-x-auto">
          {items.map((item) => {
            const isActive = activeView === item.id;

            return (
              <button
                key={item.id}
                aria-pressed={isActive}
                className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                }`}
                onClick={() => onSelect(item.id)}
                type="button"
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <button
          className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled}
          onClick={onLogout}
          type="button"
        >
          {disabled ? "Logging out..." : "Log Out"}
        </button>
      </div>
    </nav>
  );
}

function AssistantPanel({
  loading,
  onPromptChange,
  onSubmit,
  prompt,
  reply,
  role,
}: {
  loading: boolean;
  onPromptChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  prompt: string;
  reply: string;
  role: Role;
}) {
  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
      <form className="flex flex-col gap-3 lg:flex-row" onSubmit={onSubmit}>
        <div className="min-w-0 flex-1">
          <label className="block text-sm font-semibold text-zinc-950" htmlFor="assistantPrompt">
            AI Automation
          </label>
          <input
            className="mt-2 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200"
            id="assistantPrompt"
            placeholder={
              role === "manager"
                ? "Create a Figma license expiring 2027-08-01"
                : "Request a laptop for Unity development"
            }
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
          />
        </div>
        <button
          className="self-end rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
          disabled={loading || !prompt.trim()}
          type="submit"
        >
          {loading ? "Thinking..." : "Run"}
        </button>
      </form>
      {reply ? <p className="mt-3 text-sm text-zinc-600">{reply}</p> : null}
    </section>
  );
}

function NewRequestForm({
  onSubmit,
  requestForm,
  saving,
  setRequestForm,
}: {
  onSubmit: (event: React.FormEvent) => void;
  requestForm: typeof emptyNewRequest;
  saving: boolean;
  setRequestForm: React.Dispatch<React.SetStateAction<typeof emptyNewRequest>>;
}) {
  return (
    <form onSubmit={onSubmit} className="rounded-md border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-zinc-950">Request New Resource</h2>
      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-zinc-700">Resource name</span>
          <input
            className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200"
            placeholder="Dell monitor, Jira license, keyboard"
            value={requestForm.assetName}
            onChange={(event) => setRequestForm({ ...requestForm, assetName: event.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Category</span>
            <select
              className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200"
              value={requestForm.category}
              onChange={(event) => setRequestForm({ ...requestForm, category: event.target.value })}
            >
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Estimated cost (VND)</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200"
              min="0"
              type="number"
              value={requestForm.estimatedCost}
              onChange={(event) =>
                setRequestForm({ ...requestForm, estimatedCost: event.target.value })
              }
            />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-medium text-zinc-700">Reason</span>
          <textarea
            className="mt-1 min-h-24 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-200"
            value={requestForm.reason}
            onChange={(event) => setRequestForm({ ...requestForm, reason: event.target.value })}
          />
        </label>
        <button
          className="w-full rounded-md bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white disabled:bg-zinc-400"
          disabled={saving}
          type="submit"
        >
          Submit Request
        </button>
      </div>
    </form>
  );
}

function UserDashboard(props: {
  activeView: DashboardView;
  assetsById: Map<string, Asset>;
  availableAssets: Asset[];
  historyStatus: string;
  myCheckouts: Checkout[];
  myRequests: AssetRequest[];
  onHistoryStatusChange: (status: string) => void;
  onRequestAvailableAsset: (assetId: string) => void;
  onRequestCheckIn: (assetId: string) => void;
  onReportBroken: (assetId: string) => void;
  onReportLost: (assetId: string) => void;
  onSubmitNewRequest: (event: React.FormEvent) => void;
  requestForm: typeof emptyNewRequest;
  saving: boolean;
  setRequestForm: React.Dispatch<React.SetStateAction<typeof emptyNewRequest>>;
}) {
  const [showNewRequestForm, setShowNewRequestForm] = useState(false);

  return (
    <section className="space-y-6">
      {props.activeView === "new_request" ? (
        <>
          <Panel
            title="Available Inventory"
            action={
              <button
                className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                disabled={props.saving}
                onClick={() => setShowNewRequestForm(true)}
                type="button"
              >
                Request New Item
              </button>
            }
          >
            <div className="divide-y divide-zinc-200">
              {props.availableAssets.length ? (
                props.availableAssets.map((asset) => (
                  <div
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    key={asset.asset_id}
                  >
                    <div>
                      <div className="font-medium text-zinc-950">{asset.asset_name}</div>
                      <div className="mt-1 text-sm text-zinc-500">
                        ID {itemId(asset.asset_id)} - {asset.category}
                        {asset.serial ? ` - Serial ${asset.serial}` : ""}
                      </div>
                      <div className="mt-2">
                        <StatusBadge status={asset.status} />
                      </div>
                    </div>
                    <button
                      className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                      disabled={props.saving}
                      onClick={() => props.onRequestAvailableAsset(asset.asset_id)}
                      type="button"
                    >
                      Request
                    </button>
                  </div>
                ))
              ) : (
                <EmptyState text="No ready-to-deploy items are available." />
              )}
            </div>
          </Panel>

          {showNewRequestForm ? (
            <NewRequestForm
              onSubmit={props.onSubmitNewRequest}
              requestForm={props.requestForm}
              saving={props.saving}
              setRequestForm={props.setRequestForm}
            />
          ) : null}
        </>
      ) : null}

      {props.activeView === "checked_out" ? (
        <Panel title="Checked Out Items">
          <div className="divide-y divide-zinc-200">
            {props.myCheckouts.length ? (
              props.myCheckouts.map((checkout) => {
                const asset = props.assetsById.get(checkout.asset_id);
                return (
                  <div key={checkout.checkout_id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-medium text-zinc-950">{asset?.asset_name || checkout.asset_id}</div>
                      <div className="mt-1 text-sm text-zinc-500">
                        ID {itemId(checkout.asset_id)} - {asset?.category || "Asset"} checked out on{" "}
                        {timestamp(checkout.checkout_ts)}
                      </div>
                      <div className="mt-2"><StatusBadge status={asset?.status || "deployed"} /></div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                        disabled={props.saving}
                        onClick={() => props.onRequestCheckIn(checkout.asset_id)}
                        type="button"
                      >
                        Return Item
                      </button>
                      <button
                        className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                        disabled={props.saving}
                        onClick={() => props.onReportBroken(checkout.asset_id)}
                        type="button"
                      >
                        Mark Broken
                      </button>
                      <button
                        className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                        disabled={props.saving}
                        onClick={() => props.onReportLost(checkout.asset_id)}
                        type="button"
                      >
                        Report Lost
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyState text="No items are currently checked out to you." />
            )}
          </div>
        </Panel>
      ) : null}

      {props.activeView === "request_history" ? (
        <Panel
          title="My Request History"
          action={
            <select
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
              value={props.historyStatus}
              onChange={(event) => props.onHistoryStatusChange(event.target.value)}
            >
              <option>All</option>
              <option value="pending_admin">Pending admin</option>
              <option value="pending_manager">Pending manager</option>
              <option value="approved">Approved</option>
              <option value="fulfilled">Fulfilled</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
            </select>
          }
        >
          <RequestTable assetsById={props.assetsById} requests={props.myRequests} />
        </Panel>
      ) : null}
    </section>
  );
}

function AdminDashboard(props: {
  activeView: DashboardView;
  adminFilter: { category: string; status: string; maxCost: string };
  assetAssignments: Record<string, string>;
  assets: Asset[];
  assetsById: Map<string, Asset>;
  availableAssets: Asset[];
  checkouts: Checkout[];
  filteredRequests: AssetRequest[];
  onAssignAsset: (assetId: string) => void;
  onAcceptRequest: (requestId: string) => void;
  onCheckInAsset: (assetId: string) => void;
  onCompleteCheckIn: (requestId: string) => void;
  onPassPurchase: (request: AssetRequest) => void;
  onReject: (requestId: string) => void;
  onStatusChange: (assetId: string, status: AssetStatus) => void;
  pendingAdminRequests: AssetRequest[];
  requestAssetAssignments: Record<string, string>;
  requestCosts: Record<string, string>;
  saving: boolean;
  setAdminFilter: React.Dispatch<React.SetStateAction<{ category: string; status: string; maxCost: string }>>;
  setAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setRequestAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setRequestCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  totalInventoryValue: number;
  users: Profile[];
  usersById: Map<string, Profile>;
}) {
  return (
    <section className="space-y-6">
      {props.activeView === "inventory" ? (
        <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["Inventory items", props.assets.length],
          ["Available items", props.availableAssets.length],
          ["Inventory value", currency(props.totalInventoryValue)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-950">{value}</div>
          </div>
        ))}
        </section>
      ) : null}

      {props.activeView === "admin_queue" ? (
        <Panel title="Admin Request Queue" action={<AdminFilters {...props} />}>
        <div className="space-y-3">
          {props.pendingAdminRequests.length ? (
            props.pendingAdminRequests.map((request) => {
              const selectedAssetId = props.requestAssetAssignments[request.request_id] || "";
              const requester = request.requester_id ? props.usersById.get(request.requester_id) : undefined;

              return (
                <RequestRow
                  key={request.request_id}
                  asset={request.asset_id ? props.assetsById.get(request.asset_id) : undefined}
                  request={request}
                  requester={requester}
                >
                  {request.request_type === "check_in" ? (
                    <button
                      className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                      disabled={props.saving}
                      onClick={() => props.onCompleteCheckIn(request.request_id)}
                      type="button"
                    >
                      Complete Check In
                    </button>
                  ) : (
                    <>
                      <select
                        className="min-w-44 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm disabled:bg-zinc-100"
                        disabled={props.saving}
                        value={selectedAssetId}
                        onChange={(event) =>
                          props.setRequestAssetAssignments({
                            ...props.requestAssetAssignments,
                            [request.request_id]: event.target.value,
                          })
                        }
                      >
                        <option value="">Select item</option>
                        {props.availableAssets.map((asset) => (
                          <option key={asset.asset_id} value={asset.asset_id}>
                            {asset.asset_name} - ID {itemId(asset.asset_id)}
                          </option>
                        ))}
                      </select>
                      <button
                        className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                        disabled={props.saving || !selectedAssetId || !requester}
                        onClick={() => props.onAcceptRequest(request.request_id)}
                        type="button"
                      >
                        Accept
                      </button>
                      <input
                        className="w-28 rounded-md border border-zinc-300 px-2 py-2 text-sm"
                        placeholder="Cost (VND)"
                        type="number"
                        value={props.requestCosts[request.request_id] || ""}
                        onChange={(event) =>
                          props.setRequestCosts({
                            ...props.requestCosts,
                            [request.request_id]: event.target.value,
                          })
                        }
                      />
                      <button
                        className="rounded-md bg-violet-700 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                        disabled={props.saving}
                        onClick={() => props.onPassPurchase(request)}
                        type="button"
                      >
                        Pass To Manager
                      </button>
                    </>
                  )}
                  <button
                    className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 disabled:opacity-60"
                    disabled={props.saving}
                    onClick={() => props.onReject(request.request_id)}
                    type="button"
                  >
                    Reject
                  </button>
                </RequestRow>
              );
            })
          ) : (
            <EmptyState text="No admin requests match the current filters." />
          )}
        </div>
        </Panel>
      ) : null}

      {props.activeView === "inventory" ? (
        <Panel title="Inventory">
        <AssetInventory
          assetAssignments={props.assetAssignments}
          assets={props.assets}
          checkouts={props.checkouts}
          onAssignAsset={props.onAssignAsset}
          onCheckInAsset={props.onCheckInAsset}
          onStatusChange={props.onStatusChange}
          role="admin"
          saving={props.saving}
          setAssetAssignments={props.setAssetAssignments}
          users={props.users}
        />
        </Panel>
      ) : null}
    </section>
  );
}

function ManagerDashboard(props: {
  activeView: DashboardView;
  assets: Asset[];
  assetsById: Map<string, Asset>;
  checkouts: Checkout[];
  managerCosts: Record<string, string>;
  newAssetForm: typeof emptyNewAsset;
  onApprovePurchase: (request: AssetRequest) => void;
  onAssignRole: (userId: string, nextRole: Role) => void;
  onCreateAsset: (event: React.FormEvent) => void;
  onDeleteAsset: (assetId: string) => void;
  onReject: (requestId: string) => void;
  pendingManagerRequests: AssetRequest[];
  profile: Profile;
  roleAssignments: Record<string, Role>;
  saving: boolean;
  setManagerCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setNewAssetForm: React.Dispatch<React.SetStateAction<typeof emptyNewAsset>>;
  setRoleAssignments: React.Dispatch<React.SetStateAction<Record<string, Role>>>;
  totalInventoryValue: number;
  users: Profile[];
  usersById: Map<string, Profile>;
}) {
  return (
    <section className="space-y-6">
      {props.activeView === "inventory" ? (
        <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["Inventory items", props.assets.length],
          ["Active checkouts", props.checkouts.length],
          ["Inventory value", currency(props.totalInventoryValue)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
            <div className="mt-2 text-2xl font-semibold text-zinc-950">{value}</div>
          </div>
        ))}
        </section>
      ) : null}

      {props.activeView === "purchase_approvals" ? (
        <Panel title="Manager Purchase Approvals">
        <div className="space-y-3">
          {props.pendingManagerRequests.length ? (
            props.pendingManagerRequests.map((request) => (
              <RequestRow
                key={request.request_id}
                asset={request.asset_id ? props.assetsById.get(request.asset_id) : undefined}
                request={request}
                requester={request.requester_id ? props.usersById.get(request.requester_id) : undefined}
              >
                <input
                  className="w-28 rounded-md border border-zinc-300 px-2 py-2 text-sm"
                  placeholder="Cost (VND)"
                  type="number"
                  value={props.managerCosts[request.request_id] || ""}
                  onChange={(event) =>
                    props.setManagerCosts({
                      ...props.managerCosts,
                      [request.request_id]: event.target.value,
                    })
                  }
                />
                <button
                  className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white"
                  disabled={props.saving}
                  onClick={() => props.onApprovePurchase(request)}
                  type="button"
                >
                  Accept Purchase
                </button>
                <button
                  className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700"
                  disabled={props.saving}
                  onClick={() => props.onReject(request.request_id)}
                  type="button"
                >
                  Reject
                </button>
              </RequestRow>
            ))
          ) : (
            <EmptyState text="No purchases are waiting for manager approval." />
          )}
        </div>
        </Panel>
      ) : null}

      {props.activeView === "role_assignments" ? (
        <Panel title="Role Assignments">
        <RoleAssignmentTable
          currentUserId={props.profile.user_id}
          onAssignRole={props.onAssignRole}
          roleAssignments={props.roleAssignments}
          saving={props.saving}
          setRoleAssignments={props.setRoleAssignments}
          users={props.users}
        />
        </Panel>
      ) : null}

      {props.activeView === "inventory" ? (
        <Panel title="Create Item">
        <NewAssetForm
          newAssetForm={props.newAssetForm}
          onSubmit={props.onCreateAsset}
          saving={props.saving}
          setNewAssetForm={props.setNewAssetForm}
        />
        </Panel>
      ) : null}

      {props.activeView === "inventory" ? (
        <Panel title="Inventory">
        <AssetInventory
          assets={props.assets}
          checkouts={props.checkouts}
          onDeleteAsset={props.onDeleteAsset}
          role="manager"
          saving={props.saving}
          users={props.users}
        />
        </Panel>
      ) : null}
    </section>
  );
}

function RoleAssignmentTable(props: {
  currentUserId: string;
  onAssignRole: (userId: string, nextRole: Role) => void;
  roleAssignments: Record<string, Role>;
  saving: boolean;
  setRoleAssignments: React.Dispatch<React.SetStateAction<Record<string, Role>>>;
  users: Profile[];
}) {
  if (!props.users.length) return <EmptyState text="No users are available." />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-semibold">User</th>
            <th className="px-4 py-3 font-semibold">User ID</th>
            <th className="px-4 py-3 font-semibold">Current Role</th>
            <th className="px-4 py-3 font-semibold">New Role</th>
            <th className="px-4 py-3 font-semibold">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {props.users.map((user) => {
            const currentRole = roleOptions.includes(user.role as Role) ? (user.role as Role) : "user";
            const nextRole = props.roleAssignments[user.user_id] || currentRole;
            const isCurrentUser = user.user_id === props.currentUserId;
            const unchanged = nextRole === currentRole;

            return (
              <tr key={user.user_id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-zinc-950">{user.user_name}</div>
                  {isCurrentUser ? (
                    <div className="mt-1 text-xs text-zinc-500">Signed-in manager</div>
                  ) : null}
                </td>
                <td className="max-w-64 break-all px-4 py-3 font-mono text-xs text-zinc-600">
                  {user.user_id}
                </td>
                <td className="px-4 py-3">
                  <span className="capitalize text-zinc-700">{currentRole}</span>
                </td>
                <td className="px-4 py-3">
                  <select
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm disabled:bg-zinc-100 disabled:text-zinc-500"
                    disabled={isCurrentUser || props.saving}
                    value={nextRole}
                    onChange={(event) =>
                      props.setRoleAssignments({
                        ...props.roleAssignments,
                        [user.user_id]: event.target.value as Role,
                      })
                    }
                  >
                    {roleOptions.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                    disabled={props.saving || isCurrentUser || unchanged}
                    onClick={() => props.onAssignRole(user.user_id, nextRole)}
                    type="button"
                  >
                    Save Role
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NewAssetForm({
  newAssetForm,
  onSubmit,
  saving,
  setNewAssetForm,
}: {
  newAssetForm: typeof emptyNewAsset;
  onSubmit: (event: React.FormEvent) => void;
  saving: boolean;
  setNewAssetForm: React.Dispatch<React.SetStateAction<typeof emptyNewAsset>>;
}) {
  return (
    <form className="grid gap-3 lg:grid-cols-[1fr_170px_160px_170px_150px_auto]" onSubmit={onSubmit}>
      <input
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
        placeholder="Item name"
        value={newAssetForm.assetName}
        onChange={(event) => setNewAssetForm({ ...newAssetForm, assetName: event.target.value })}
      />
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={newAssetForm.category}
        onChange={(event) => setNewAssetForm({ ...newAssetForm, category: event.target.value })}
      >
        {categories.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <input
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
        placeholder="Serial"
        value={newAssetForm.serial}
        onChange={(event) => setNewAssetForm({ ...newAssetForm, serial: event.target.value })}
      />
      <input
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
        type="date"
        value={newAssetForm.expirationDate}
        onChange={(event) =>
          setNewAssetForm({ ...newAssetForm, expirationDate: event.target.value })
        }
      />
      <input
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
        min="0"
        placeholder="Cost (VND)"
        type="number"
        value={newAssetForm.purchaseCost}
        onChange={(event) => setNewAssetForm({ ...newAssetForm, purchaseCost: event.target.value })}
      />
      <button
        className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
        disabled={saving || !newAssetForm.assetName.trim()}
        type="submit"
      >
        Create
      </button>
    </form>
  );
}

function AdminFilters(props: Pick<React.ComponentProps<typeof AdminDashboard>, "adminFilter" | "setAdminFilter">) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={props.adminFilter.category}
        onChange={(event) => props.setAdminFilter({ ...props.adminFilter, category: event.target.value })}
      >
        <option>All</option>
        {categories.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={props.adminFilter.status}
        onChange={(event) => props.setAdminFilter({ ...props.adminFilter, status: event.target.value })}
      >
        <option>All</option>
        <option value="pending_admin">Pending admin</option>
        <option value="pending_manager">Pending manager</option>
        <option value="approved">Approved</option>
        <option value="fulfilled">Fulfilled</option>
        <option value="completed">Completed</option>
        <option value="rejected">Rejected</option>
      </select>
      <input
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
        min="0"
        placeholder="Max cost (VND)"
        type="number"
        value={props.adminFilter.maxCost}
        onChange={(event) => props.setAdminFilter({ ...props.adminFilter, maxCost: event.target.value })}
      />
    </div>
  );
}

function Panel({
  action,
  children,
  title,
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
  title: string;
}) {
  return (
    <section className="rounded-md border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-zinc-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-zinc-950">{title}</h2>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function RequestRow({
  asset,
  children,
  request,
  requester,
}: {
  asset?: Asset;
  children?: React.ReactNode;
  request: AssetRequest;
  requester?: Profile;
}) {
  return (
    <div className="rounded-md border border-zinc-200 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-medium text-zinc-950">
              {request.requested_asset_name || asset?.asset_name || "Asset request"}
            </div>
            <StatusBadge status={request.status} />
          </div>
          <div className="mt-1 text-sm text-zinc-500">
            {requestTypes[request.request_type] || request.request_type}
            {request.category || asset?.category ? ` - ${request.category || asset?.category}` : ""}
            {request.estimated_cost ? ` - ${currency(request.estimated_cost)}` : ""}
          </div>
          {asset ? (
            <div className="mt-2 text-xs font-medium text-zinc-500">
              Item ID: {itemId(asset.asset_id)}
            </div>
          ) : null}
          <div className="mt-2 text-sm font-medium text-zinc-700">
            Requester: {requester?.user_name || "Unknown user"}
          </div>
          {request.reason ? <div className="mt-2 text-sm text-zinc-600">{request.reason}</div> : null}
          {request.admin_note ? (
            <div className="mt-2 text-xs text-zinc-500">Admin: {request.admin_note}</div>
          ) : null}
        </div>
        {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      </div>
    </div>
  );
}

function RequestTable({
  assetsById,
  requests,
}: {
  assetsById: Map<string, Asset>;
  requests: AssetRequest[];
}) {
  if (!requests.length) return <EmptyState text="No requests match this status." />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-semibold">Request</th>
            <th className="px-4 py-3 font-semibold">Type</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Submitted</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {requests.map((request) => {
            const asset = request.asset_id ? assetsById.get(request.asset_id) : null;
            return (
              <tr key={request.request_id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-zinc-950">
                    {request.requested_asset_name || asset?.asset_name || "Asset request"}
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">{request.reason || "No reason added"}</div>
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {requestTypes[request.request_type] || request.request_type}
                </td>
                <td className="px-4 py-3"><StatusBadge status={request.status} /></td>
                <td className="px-4 py-3 text-zinc-500">{timestamp(request.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AssetInventory({
  assetAssignments = {},
  assets,
  checkouts,
  onAssignAsset,
  onCheckInAsset,
  onDeleteAsset,
  onStatusChange,
  role,
  saving,
  setAssetAssignments,
  users,
}: {
  assetAssignments?: Record<string, string>;
  assets: Asset[];
  checkouts: Checkout[];
  onAssignAsset?: (assetId: string) => void;
  onCheckInAsset?: (assetId: string) => void;
  onDeleteAsset?: (assetId: string) => void;
  onStatusChange?: (assetId: string, status: AssetStatus) => void;
  role: "admin" | "manager";
  saving: boolean;
  setAssetAssignments?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  users: Profile[];
}) {
  const checkoutsByAssetId = new Map(checkouts.map((checkout) => [checkout.asset_id, checkout]));
  const usersById = new Map(users.map((user) => [user.user_id, user]));
  const showActions = role === "admin" || role === "manager";

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1240px] text-left text-sm">
        <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-semibold">Asset</th>
            <th className="px-4 py-3 font-semibold">Asset ID</th>
            <th className="px-4 py-3 font-semibold">Category</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Cost</th>
            <th className="px-4 py-3 font-semibold">Serial</th>
            <th className="px-4 py-3 font-semibold">Expiration</th>
            <th className="px-4 py-3 font-semibold">Assigned To</th>
            {showActions ? <th className="px-4 py-3 font-semibold">Action</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {assets.map((asset) => {
            const checkout = checkoutsByAssetId.get(asset.asset_id);
            const assignedUser = checkout ? usersById.get(checkout.checked_out_to) : null;
            const canCheckOut = asset.status === "ready to deploy" && !checkout;
            const selectedUserId = assetAssignments[asset.asset_id] || "";
            const selectedStatus = assetStatusOptions.includes(asset.status as AssetStatus)
              ? (asset.status as AssetStatus)
              : "ready to deploy";

            return (
              <tr key={asset.asset_id}>
                <td className="px-4 py-3 font-medium text-zinc-950">{asset.asset_name}</td>
                <td className="max-w-72 break-all px-4 py-3 font-mono text-xs text-zinc-500">
                  <div className="font-semibold text-zinc-700">{itemId(asset.asset_id)}</div>
                  <div className="mt-1">{asset.asset_id}</div>
                </td>
                <td className="px-4 py-3 text-zinc-600">{asset.category}</td>
                <td className="px-4 py-3">
                  {role === "admin" && onStatusChange ? (
                    <select
                      className="w-44 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm disabled:bg-zinc-100"
                      disabled={saving}
                      value={selectedStatus}
                      onChange={(event) =>
                        onStatusChange(asset.asset_id, event.target.value as AssetStatus)
                      }
                    >
                      {assetStatusOptions.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={asset.status} />
                  )}
                </td>
                <td className="px-4 py-3 text-zinc-600">{currency(asset.purchase_cost)}</td>
                <td className="px-4 py-3 text-zinc-500">{asset.serial || "-"}</td>
                <td className="px-4 py-3 text-zinc-500">{dateOnly(asset.expiration_date)}</td>
                <td className="px-4 py-3 text-zinc-600">
                  {assignedUser?.user_name || "-"}
                </td>
                {role === "admin" ? (
                  <td className="px-4 py-3">
                    {checkout ? (
                      <button
                        className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-700 disabled:opacity-60"
                        disabled={saving}
                        onClick={() => onCheckInAsset?.(asset.asset_id)}
                        type="button"
                      >
                        Check In
                      </button>
                    ) : (
                      <div className="flex min-w-[280px] flex-col gap-2 sm:flex-row">
                        <select
                          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm disabled:bg-zinc-100"
                          disabled={saving || !canCheckOut}
                          value={selectedUserId}
                          onChange={(event) =>
                            setAssetAssignments?.({
                              ...assetAssignments,
                              [asset.asset_id]: event.target.value,
                            })
                          }
                        >
                          <option value="">Select user</option>
                          {users.map((user) => (
                            <option key={user.user_id} value={user.user_id}>
                              {user.user_name}
                            </option>
                          ))}
                        </select>
                        <button
                          className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                          disabled={saving || !canCheckOut || !selectedUserId}
                          onClick={() => onAssignAsset?.(asset.asset_id)}
                          type="button"
                        >
                          Check Out
                        </button>
                      </div>
                    )}
                  </td>
                ) : null}
                {role === "manager" ? (
                  <td className="px-4 py-3">
                    <button
                      className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 disabled:opacity-60"
                      disabled={saving}
                      onClick={() => onDeleteAsset?.(asset.asset_id)}
                      type="button"
                    >
                      Remove
                    </button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-md border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">{text}</div>;
}
