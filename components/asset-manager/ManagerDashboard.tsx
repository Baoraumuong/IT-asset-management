"use client";

import React from "react";
import type {
  Asset,
  AssetHistory,
  AssetRequest,
  Checkout,
  DashboardView,
  NewAssetFormState,
  Profile,
  Role,
} from "@/types/asset-manager";
import { roleOptions } from "@/constants/asset-manager";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import {
  ActivityHistoryTable,
  AssetInventory,
  HistoryActionFilter,
  NewAssetForm,
  RequestRow,
} from "./shared";

export function ManagerDashboard(props: {
  activeView: DashboardView;
  assets: Asset[];
  assetsById: Map<string, Asset>;
  checkouts: Checkout[];
  history: AssetHistory[];
  historyAction: string;
  managerCosts: Record<string, string>;
  newAssetForm: NewAssetFormState;
  onApprovePurchase: (request: AssetRequest) => void;
  onAssignRole: (userId: string, nextRole: Role) => void;
  onCreateAsset: (event: React.FormEvent) => void;
  onDeleteAsset: (assetId: string) => void;
  onReject: (requestId: string) => void;
  pendingManagerRequests: AssetRequest[];
  profile: Profile;
  roleAssignments: Record<string, Role>;
  saving: boolean;
  setHistoryAction: (action: string) => void;
  setManagerCosts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setNewAssetForm: React.Dispatch<React.SetStateAction<NewAssetFormState>>;
  setRoleAssignments: React.Dispatch<React.SetStateAction<Record<string, Role>>>;
  users: Profile[];
  usersById: Map<string, Profile>;
}) {
  return (
    <section className="space-y-6">
      {props.activeView === "inventory" ? (
        <section className="grid gap-4 lg:grid-cols-3">
          {[
            ["Inventory Items", props.assets.length],
            ["Software Items", props.assets.filter((asset) => asset.category === "Software").length],
            ["Assigned Items", props.checkouts.length],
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
