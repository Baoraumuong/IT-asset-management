"use client";

import React from "react";
import type {
  Asset,
  AssetHistory,
  AssetRequest,
  AssetStatus,
  Checkout,
  DashboardView,
  Profile,
} from "@/types/asset-manager";
import { categories } from "@/constants/asset-manager";
import { currency } from "@/lib/utils/formatting";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import {
  ActivityHistoryTable,
  AssetInventory,
  HistoryActionFilter,
  RequestRow,
} from "./shared";

export type AdminFilterState = { category: string; status: string; maxCost: string };

export function AdminDashboard(props: {
  activeView: DashboardView;
  adminFilter: AdminFilterState;
  assetAssignments: Record<string, string>;
  assets: Asset[];
  assetsById: Map<string, Asset>;
  availableAssets: Asset[];
  checkouts: Checkout[];
  filteredRequests: AssetRequest[];
  history: AssetHistory[];
  historyAction: string;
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
  setAdminFilter: React.Dispatch<React.SetStateAction<AdminFilterState>>;
  setAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setHistoryAction: (action: string) => void;
  setRequestAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setRequestCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  totalInventoryValue: number;
  users: Profile[];
  usersById: Map<string, Profile>;
}) {
  return (
    <section className="space-y-6">
      {props.activeView === "inventory" ? (
        <section className="grid gap-4 lg:grid-cols-4">
          {[
            ["Total Assets", props.assets.length],
            ["Ready", props.assets.filter((asset) => asset.status === "ready to deploy").length],
            ["Deployed", props.assets.filter((asset) => asset.status === "deployed").length],
            ["Value", currency(props.totalInventoryValue)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</div>
              <div className="mt-2 text-2xl font-semibold text-zinc-950">{value}</div>
            </div>
          ))}
        </section>
      ) : null}

      {props.activeView === "admin_queue" ? (
        <Panel
          title="Admin Request Queue"
          action={<AdminFilters adminFilter={props.adminFilter} setAdminFilter={props.setAdminFilter} />}
        >
          <div className="space-y-3">
            {props.pendingAdminRequests.length ? (
              props.pendingAdminRequests.map((request) => {
                const asset = request.asset_id ? props.assetsById.get(request.asset_id) : undefined;
                const requester = request.requester_id ? props.usersById.get(request.requester_id) : undefined;
                const selectedAssetId = props.requestAssetAssignments[request.request_id] || "";

                return (
                  <RequestRow key={request.request_id} asset={asset} request={request} requester={requester}>
                    {request.request_type === "check_in" ? (
                      <button
                        className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                        disabled={props.saving}
                        onClick={() => props.onCompleteCheckIn(request.request_id)}
                        type="button"
                      >
                        Complete Check-In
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
                              {asset.asset_name}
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

      {props.activeView === "activity_history" ? (
        <Panel
          title="Team Activity History"
          action={
            <HistoryActionFilter
              historyAction={props.historyAction}
              onHistoryActionChange={props.setHistoryAction}
            />
          }
        >
          <ActivityHistoryTable
            assetsById={props.assetsById}
            history={props.history}
            usersById={props.usersById}
          />
        </Panel>
      ) : null}
    </section>
  );
}

function AdminFilters({
  adminFilter,
  setAdminFilter,
}: {
  adminFilter: AdminFilterState;
  setAdminFilter: React.Dispatch<React.SetStateAction<AdminFilterState>>;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={adminFilter.category}
        onChange={(event) => setAdminFilter({ ...adminFilter, category: event.target.value })}
      >
        <option>All</option>
        {categories.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={adminFilter.status}
        onChange={(event) => setAdminFilter({ ...adminFilter, status: event.target.value })}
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
        value={adminFilter.maxCost}
        onChange={(event) => setAdminFilter({ ...adminFilter, maxCost: event.target.value })}
      />
    </div>
  );
}
