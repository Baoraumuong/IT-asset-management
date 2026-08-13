"use client";

import React, { useState } from "react";
import type {
  Asset,
  AssetHistory,
  AssetRequest,
  Checkout,
  DashboardView,
  NewRequestFormState,
} from "@/types/asset-manager";
import { itemId, timestamp } from "@/lib/utils/formatting";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  ActivityHistoryTable,
  HistoryActionFilter,
  NewRequestForm,
  RequestTable,
} from "./shared";

export function UserDashboard(props: {
  activeView: DashboardView;
  assetsById: Map<string, Asset>;
  availableAssets: Asset[];
  history: AssetHistory[];
  historyAction: string;
  historyStatus: string;
  myCheckouts: Checkout[];
  myRequests: AssetRequest[];
  onHistoryActionChange: (action: string) => void;
  onHistoryStatusChange: (status: string) => void;
  onRequestAvailableAsset: (assetId: string) => void;
  onRequestCheckIn: (assetId: string) => void;
  onReportBroken: (assetId: string) => void;
  onReportLost: (assetId: string) => void;
  onSubmitNewRequest: (event: React.FormEvent) => void;
  requestForm: NewRequestFormState;
  saving: boolean;
  setRequestForm: React.Dispatch<React.SetStateAction<NewRequestFormState>>;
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
              <EmptyState text="No assets are checked out to you." />
            )}
          </div>
        </Panel>
      ) : null}

      {props.activeView === "request_history" ? (
        <div className="space-y-6">
          <Panel
            title="My Activity History"
            action={
              <HistoryActionFilter
                historyAction={props.historyAction}
                onHistoryActionChange={props.onHistoryActionChange}
              />
            }
          >
            <ActivityHistoryTable assetsById={props.assetsById} history={props.history} />
          </Panel>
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
        </div>
      ) : null}
    </section>
  );
}
