"use client";

import React, { useState } from "react";
import {
  assetStatusOptions,
  categories,
  historyActions,
  inventoryPageSize,
  requestTypes,
} from "@/constants/asset-manager";
import { dateOnly, currency, itemId, prettyStatus, timestamp } from "@/lib/utils/formatting";
import type {
  Asset,
  AssetHistory,
  AssetRequest,
  AssetStatus,
  Checkout,
  NewAssetFormState,
  NewRequestFormState,
  Profile,
} from "@/types/asset-manager";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function NewRequestForm({
  onSubmit,
  requestForm,
  saving,
  setRequestForm,
}: {
  onSubmit: (event: React.FormEvent) => void;
  requestForm: NewRequestFormState;
  saving: boolean;
  setRequestForm: React.Dispatch<React.SetStateAction<NewRequestFormState>>;
}) {
  return (
    // form submit new request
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

export function NewAssetForm({
  newAssetForm,
  onSubmit,
  saving,
  setNewAssetForm,
}: {
  newAssetForm: NewAssetFormState;
  onSubmit: (event: React.FormEvent) => void;
  saving: boolean;
  setNewAssetForm: React.Dispatch<React.SetStateAction<NewAssetFormState>>;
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

export function RequestRow({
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

export function RequestTable({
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

export function HistoryActionFilter({
  historyAction,
  onHistoryActionChange,
}: {
  historyAction: string;
  onHistoryActionChange: (action: string) => void;
}) {
  return (
    <select
      className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
      value={historyAction}
      onChange={(event) => onHistoryActionChange(event.target.value)}
    >
      <option>All</option>
      {Object.entries(historyActions).map(([action, label]) => (
        <option key={action} value={action}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function ActivityHistoryTable({
  assetsById,
  history,
  usersById,
}: {
  assetsById: Map<string, Asset>;
  history: AssetHistory[];
  usersById?: Map<string, Profile>;
}) {
  if (!history.length) return <EmptyState text="No activity history matches this filter." />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-3 font-semibold">Action</th>
            <th className="px-4 py-3 font-semibold">Asset</th>
            <th className="px-4 py-3 font-semibold">Actor</th>
            <th className="px-4 py-3 font-semibold">User</th>
            <th className="px-4 py-3 font-semibold">Request</th>
            <th className="px-4 py-3 font-semibold">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {history.map((entry) => {
            const asset = entry.asset_id ? assetsById.get(entry.asset_id) : null;
            const actor = entry.actor_id ? usersById?.get(entry.actor_id) : null;
            const target = entry.target_user_id ? usersById?.get(entry.target_user_id) : null;

            return (
              <tr key={entry.history_id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-zinc-950">
                    {historyActions[entry.action] || prettyStatus(entry.action)}
                  </div>
                  {entry.note ? (
                    <div className="mt-1 text-xs text-zinc-500">{entry.note}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {asset ? (
                    <>
                      <div className="font-medium text-zinc-800">{asset.asset_name}</div>
                      <div className="mt-1 font-mono text-xs text-zinc-500">
                        {itemId(asset.asset_id)}
                      </div>
                    </>
                  ) : entry.asset_id ? (
                    <span className="font-mono text-xs">{itemId(entry.asset_id)}</span>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {actor?.user_name || (entry.actor_id ? itemId(entry.actor_id) : "-")}
                </td>
                <td className="px-4 py-3 text-zinc-600">
                  {target?.user_name || (entry.target_user_id ? itemId(entry.target_user_id) : "-")}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                  {entry.request_id ? itemId(entry.request_id) : "-"}
                </td>
                <td className="px-4 py-3 text-zinc-500">{timestamp(entry.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function AssetInventory({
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
  const [assetPage, setAssetPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(assets.length / inventoryPageSize));
  const currentPage = Math.min(assetPage, pageCount - 1);
  const firstAssetIndex = currentPage * inventoryPageSize;
  const visibleAssets = assets.slice(firstAssetIndex, firstAssetIndex + inventoryPageSize);
  const visibleStart = assets.length ? firstAssetIndex + 1 : 0;
  const visibleEnd = Math.min(firstAssetIndex + visibleAssets.length, assets.length);

  return (
    <div className="space-y-4">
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
            {visibleAssets.map((asset) => {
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

      <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
        <span>
          Showing {visibleStart}-{visibleEnd} of {assets.length} items
        </span>
        <div className="flex gap-2">
          <button
            className="rounded-md border border-zinc-300 px-3 py-2 font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={currentPage === 0}
            onClick={() => setAssetPage((page) => Math.max(page - 1, 0))}
            type="button"
          >
            Back
          </button>
          <button
            className="rounded-md border border-zinc-300 px-3 py-2 font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={currentPage >= pageCount - 1}
            onClick={() => setAssetPage((page) => Math.min(page + 1, pageCount - 1))}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
