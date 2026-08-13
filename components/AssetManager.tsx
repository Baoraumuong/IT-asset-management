"use client";

import React from "react";
import { AdminDashboard } from "@/components/asset-manager/AdminDashboard";
import { ManagerDashboard } from "@/components/asset-manager/ManagerDashboard";
import { UserDashboard } from "@/components/asset-manager/UserDashboard";
import { useAssetManager } from "@/components/asset-manager/useAssetManager";
import type { DashboardView, Role } from "@/types/asset-manager";

export default function AssetManager() {
  const manager = useAssetManager();

  if (manager.loading) {
    return <div className="rounded-md border border-zinc-200 bg-white p-6 text-zinc-500">Loading dashboard...</div>;
  }

  if (!manager.data) {
    return (
      <div className="rounded-md border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {manager.error || "Dashboard data is unavailable."}
      </div>
    );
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
            ["Welcome", manager.data.profile.user_name],
            ["Role", manager.data.role],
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

      {manager.error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {manager.error}
        </div>
      ) : null}

      <DashboardNav
        activeView={manager.selectedView}
        disabled={manager.loggingOut}
        items={manager.navItems}
        onLogout={manager.handleLogout}
        onSelect={manager.setActiveView}
      />

      <AssistantPanel
        loading={manager.assistantLoading}
        onPromptChange={manager.setAssistantPrompt}
        onSubmit={manager.runAssistant}
        prompt={manager.assistantPrompt}
        reply={manager.assistantReply}
        role={manager.data.role}
      />

      {manager.data.role === "user" ? (
        <UserDashboard
          activeView={manager.selectedView}
          assetsById={manager.lookups.assetById}
          availableAssets={manager.availableAssets}
          history={manager.visibleHistory}
          historyAction={manager.historyAction}
          historyStatus={manager.historyStatus}
          myCheckouts={manager.myCheckouts}
          myRequests={manager.myRequests}
          onHistoryActionChange={manager.setHistoryAction}
          onHistoryStatusChange={manager.setHistoryStatus}
          onRequestAvailableAsset={(assetId) =>
            manager.runRest("/api/asset-requests", {
              body: { requestType: "new_resource", assetId },
            })
          }
          onRequestCheckIn={(assetId) =>
            manager.runRest("/api/asset-requests", {
              body: { requestType: "check_in", assetId },
            })
          }
          onReportBroken={(assetId) =>
            manager.runRest(`/api/assets/${encodeURIComponent(assetId)}/reports`, {
              body: {
                reportType: "broken",
                reason: "Item marked broken by user; replacement requested.",
              },
            })
          }
          onReportLost={(assetId) =>
            manager.runRest(`/api/assets/${encodeURIComponent(assetId)}/reports`, {
              body: {
                reportType: "lost",
                reason: "Item reported lost by user; replacement or retirement review requested.",
              },
            })
          }
          onSubmitNewRequest={manager.submitNewRequest}
          requestForm={manager.requestForm}
          saving={manager.saving}
          setRequestForm={manager.setRequestForm}
        />
      ) : null}

      {manager.data.role === "admin" ? (
        <AdminDashboard
          activeView={manager.selectedView}
          adminFilter={manager.adminFilter}
          assetAssignments={manager.assetAssignments}
          assets={manager.data.assets}
          assetsById={manager.lookups.assetById}
          availableAssets={manager.availableAssets}
          checkouts={manager.data.checkouts}
          filteredRequests={manager.filteredRequests}
          history={manager.visibleHistory}
          historyAction={manager.historyAction}
          onAssignAsset={(assetId) =>
            manager.runRest("/api/checkouts", {
              body: {
                assetId,
                userId: manager.assetAssignments[assetId],
                note: "Checked out from inventory.",
              },
            })
          }
          onAcceptRequest={(requestId) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(requestId)}`, {
              method: "PATCH",
              body: {
                status: "fulfilled",
                assetId: manager.requestAssetAssignments[requestId],
                note: "Accepted and assigned from inventory.",
              },
            })
          }
          onCheckInAsset={(assetId) =>
            manager.runRest(`/api/assets/${encodeURIComponent(assetId)}/checkout`, {
              method: "DELETE",
            })
          }
          onCompleteCheckIn={(requestId) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(requestId)}`, {
              method: "PATCH",
              body: { status: "completed" },
            })
          }
          onPassPurchase={(request) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(request.request_id)}`, {
              method: "PATCH",
              body: {
                status: "pending_manager",
                estimatedCost: manager.requestCosts[request.request_id] || request.estimated_cost,
              },
            })
          }
          onReject={(requestId) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(requestId)}`, {
              method: "PATCH",
              body: { status: "rejected" },
            })
          }
          onStatusChange={(assetId, status) =>
            manager.runRest(`/api/assets/${encodeURIComponent(assetId)}`, {
              method: "PATCH",
              body: { status },
            })
          }
          pendingAdminRequests={manager.pendingAdminRequests}
          requestAssetAssignments={manager.requestAssetAssignments}
          requestCosts={manager.requestCosts}
          saving={manager.saving}
          setHistoryAction={manager.setHistoryAction}
          setAdminFilter={manager.setAdminFilter}
          setAssetAssignments={manager.setAssetAssignments}
          setRequestAssetAssignments={manager.setRequestAssetAssignments}
          setRequestCosts={manager.setRequestCosts}
          totalInventoryValue={manager.totalInventoryValue}
          users={manager.data.users}
          usersById={manager.lookups.userById}
        />
      ) : null}

      {manager.data.role === "manager" ? (
        <ManagerDashboard
          activeView={manager.selectedView}
          assets={manager.data.assets}
          assetsById={manager.lookups.assetById}
          checkouts={manager.data.checkouts}
          history={manager.visibleHistory}
          historyAction={manager.historyAction}
          managerCosts={manager.managerCosts}
          newAssetForm={manager.newAssetForm}
          onApprovePurchase={(request) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(request.request_id)}`, {
              method: "PATCH",
              body: {
                status: "approved",
                purchaseCost: manager.managerCosts[request.request_id] || request.estimated_cost,
              },
            })
          }
          onReject={(requestId) =>
            manager.runRest(`/api/asset-requests/${encodeURIComponent(requestId)}`, {
              method: "PATCH",
              body: { status: "rejected" },
            })
          }
          onCreateAsset={manager.submitNewAsset}
          onDeleteAsset={(assetId) =>
            manager.runRest(`/api/assets/${encodeURIComponent(assetId)}`, {
              method: "DELETE",
            })
          }
          onAssignRole={(userId, nextRole) =>
            manager.runRest(`/api/users/${encodeURIComponent(userId)}/role`, {
              method: "PATCH",
              body: { role: nextRole },
            })
          }
          pendingManagerRequests={manager.pendingManagerRequests}
          profile={manager.data.profile}
          roleAssignments={manager.roleAssignments}
          saving={manager.saving}
          setHistoryAction={manager.setHistoryAction}
          setManagerCosts={manager.setManagerCosts}
          setNewAssetForm={manager.setNewAssetForm}
          setRoleAssignments={manager.setRoleAssignments}
          users={manager.data.users}
          usersById={manager.lookups.userById}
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
    <nav className="rounded-md border border-zinc-200 bg-white p-2 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1">
          {items.map((item) => {
            const active = item.id === activeView;
            return (
              <button
                key={item.id}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  active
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
