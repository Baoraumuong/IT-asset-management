"use client";

import React from "react";
import type {
  Asset,
  AssetHistory,
  AssetRequest,
  AssetStatus,
  Checkout,
  DashboardView,
  NewAssetFormState,
  Profile,
  Role,
} from "@/types/asset-manager";
import { categories, roleOptions } from "@/constants/asset-manager";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import {
  ActivityHistoryTable,
  AssetInventory,
  HistoryActionFilter,
  InventoryImportForm,
  InventorySummary,
  MyAssetsPanel,
  NewAssetForm,
  RequestRow,
} from "./shared";

export type RequestFilterState = { category: string; status: string; maxCost: string };

export function ManagerDashboard(props: {
  activeView: DashboardView;
  assetAssignments: Record<string, string>;
  assets: Asset[];
  assetsById: Map<string, Asset>;
  availableAssets: Asset[];
  checkouts: Checkout[];
  filteredRequests: AssetRequest[];
  history: AssetHistory[];
  historyAction: string;
  inventoryImportSummary: string;
  managerCosts: Record<string, string>;
  myCheckouts: Checkout[];
  newAssetForm: NewAssetFormState;
  onAcceptRequest: (requestId: string) => void;
  onApprovePurchase: (request: AssetRequest) => void;
  onAssignAsset: (assetId: string) => void;
  onAssignRole: (userId: string, nextRole: Role) => void;
  onCheckInAsset: (assetId: string) => void;
  onCompleteCheckIn: (requestId: string) => void;
  onCreateAsset: (event: React.FormEvent) => void;
  onDeleteAsset: (assetId: string) => void;
  onImportInventory: (file: File) => Promise<boolean>;
  onReject: (requestId: string) => void;
  onRequestCheckIn: (assetId: string) => void;
  onReportBroken: (assetId: string) => void;
  onReportLost: (assetId: string) => void;
  onSendToPurchase: (request: AssetRequest) => void;
  onStatusChange: (assetId: string, status: AssetStatus) => void;
  pendingManagerRequests: AssetRequest[];
  profile: Profile;
  requestFilter: RequestFilterState;
  requestAssetAssignments: Record<string, string>;
  requestCosts: Record<string, string>;
  roleAssignments: Record<string, Role>;
  saving: boolean;
  setAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setHistoryAction: (action: string) => void;
  setManagerCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setNewAssetForm: React.Dispatch<React.SetStateAction<NewAssetFormState>>;
  setRequestAssetAssignments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setRequestCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setRequestFilter: React.Dispatch<React.SetStateAction<RequestFilterState>>;
  setRoleAssignments: React.Dispatch<React.SetStateAction<Record<string, Role>>>;
  users: Profile[];
  usersById: Map<string, Profile>;
}) {
  return (
    <section className="space-y-6">
      {props.activeView === "checked_out" ? (
        <Panel title="Checked Out Items">
          <MyAssetsPanel
            assetsById={props.assetsById}
            myCheckouts={props.myCheckouts}
            onRequestCheckIn={props.onRequestCheckIn}
            onReportBroken={props.onReportBroken}
            onReportLost={props.onReportLost}
            saving={props.saving}
          />
        </Panel>
      ) : null}

      {props.activeView === "request_queue" ? (
        <Panel
          title="Request Queue"
          action={
            <RequestFilters
              requestFilter={props.requestFilter}
              setRequestFilter={props.setRequestFilter}
            />
          }
        >
          <div className="space-y-3">
            {props.filteredRequests.length ? (
              props.filteredRequests.map((request) => {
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
                          onClick={() => props.onSendToPurchase(request)}
                          type="button"
                        >
                          Send To Purchase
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
              <EmptyState text="No requests match the current filters." />
            )}
          </div>
        </Panel>
      ) : null}

      {props.activeView === "purchase_approvals" ? (
        <>
          <Panel title="Create a New Item">
            <NewAssetForm
              newAssetForm={props.newAssetForm}
              onSubmit={props.onCreateAsset}
              saving={props.saving}
              setNewAssetForm={props.setNewAssetForm}
            />
          </Panel>

          <Panel title="Purchase Approvals">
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
                      className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-zinc-400"
                      disabled={props.saving}
                      onClick={() => props.onApprovePurchase(request)}
                      type="button"
                    >
                      Approve Purchase
                    </button>
                    <button
                      className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 disabled:opacity-60"
                      disabled={props.saving}
                      onClick={() => props.onReject(request.request_id)}
                      type="button"
                    >
                      Reject
                    </button>
                  </RequestRow>
                ))
              ) : (
                <EmptyState text="No purchases are waiting for approval." />
              )}
            </div>
          </Panel>
        </>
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
        <Panel title="Inventory">
          <InventorySummary assets={props.assets} />
          <InventoryImportForm
            importSummary={props.inventoryImportSummary}
            onImport={props.onImportInventory}
            saving={props.saving}
          />
          <AssetInventory
            assetAssignments={props.assetAssignments}
            assets={props.assets}
            checkouts={props.checkouts}
            onAssignAsset={props.onAssignAsset}
            onCheckInAsset={props.onCheckInAsset}
            onDeleteAsset={props.onDeleteAsset}
            onStatusChange={props.onStatusChange}
            saving={props.saving}
            setAssetAssignments={props.setAssetAssignments}
            users={props.users}
          />
        </Panel>
      ) : null}

      {props.activeView === "activity_history" ? (
        <Panel
          title="Organization Activity History"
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

function RequestFilters({
  requestFilter,
  setRequestFilter,
}: {
  requestFilter: RequestFilterState;
  setRequestFilter: React.Dispatch<React.SetStateAction<RequestFilterState>>;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={requestFilter.category}
        onChange={(event) => setRequestFilter({ ...requestFilter, category: event.target.value })}
      >
        <option>All</option>
        {categories.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <select
        className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
        value={requestFilter.status}
        onChange={(event) => setRequestFilter({ ...requestFilter, status: event.target.value })}
      >
        <option>All</option>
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
        value={requestFilter.maxCost}
        onChange={(event) => setRequestFilter({ ...requestFilter, maxCost: event.target.value })}
      />
    </div>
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
