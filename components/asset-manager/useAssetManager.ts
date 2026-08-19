"use client";

import { useEffect, useMemo, useState } from "react";
import type React from "react";
import { emptyNewAsset, emptyNewRequest, roleNavItems } from "@/constants/asset-manager";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser-client";
import type { DashboardData, DashboardView, Role } from "@/types/asset-manager";
import type { RequestFilterState } from "./ManagerDashboard";

export function useAssetManager() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [activeView, setActiveView] = useState<DashboardView>("new_request");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [requestForm, setRequestForm] = useState(emptyNewRequest);
  const [newAssetForm, setNewAssetForm] = useState(emptyNewAsset);
  const [historyStatus, setHistoryStatus] = useState("All");
  const [historyAction, setHistoryAction] = useState("All");
  const [requestFilter, setRequestFilter] = useState<RequestFilterState>({
    category: "All",
    status: "All",
    maxCost: "",
  });
  const [assetAssignments, setAssetAssignments] = useState<Record<string, string>>({});
  const [requestAssetAssignments, setRequestAssetAssignments] = useState<Record<string, string>>({});
  const [managerCosts, setManagerCosts] = useState<Record<string, string>>({});
  const [requestCosts, setRequestCosts] = useState<Record<string, string>>({});
  const [roleAssignments, setRoleAssignments] = useState<Record<string, Role>>({});
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [assistantReply, setAssistantReply] = useState("");
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [inventoryImportSummary, setInventoryImportSummary] = useState("");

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

  async function runRest(
    path: string,
    options: {
      method?: "POST" | "PATCH" | "DELETE";
      body?: Record<string, unknown>;
    } = {}
  ) {
    setSaving(true);
    setError("");

    const res = await fetch(path, {
      method: options.method || "POST",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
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
    const assetById = new Map();
    const userById = new Map();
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
      const categoryOk = requestFilter.category === "All" || category === requestFilter.category;
      const statusOk = requestFilter.status === "All" || request.status === requestFilter.status;
      const costOk = requestFilter.maxCost === "" || cost <= Number(requestFilter.maxCost);

      return categoryOk && statusOk && costOk;
    });
  }, [requestFilter, data, lookups.assetById]);

  const myCheckouts = data?.checkouts.filter(
    (checkout) => checkout.checked_out_to === data.profile.user_id
  ) || [];
  const myRequests =
    historyStatus === "All"
      ? data?.requests || []
      : data?.requests.filter((request) => request.status === historyStatus) || [];
  const visibleHistory =
    historyAction === "All"
      ? data?.history || []
      : data?.history.filter((entry) => entry.action === historyAction) || [];
  const pendingManagerRequests = filteredRequests.filter(
    (request) => request.status === "pending_manager"
  );
  const navItems = data ? roleNavItems[data.role] : roleNavItems.user;
  const selectedView = navItems.some((item) => item.id === activeView)
    ? activeView
    : navItems[0].id;

  async function submitNewRequest(event: React.FormEvent) {
    event.preventDefault();
    if (!requestForm.assetName.trim()) return;

    const ok = await runRest("/api/asset-requests", {
      body: {
        requestType: "new_resource",
        assetName: requestForm.assetName,
        category: requestForm.category,
        estimatedCost: requestForm.estimatedCost,
        reason: requestForm.reason,
      },
    });

    if (ok) setRequestForm(emptyNewRequest);
  }

  async function submitNewAsset(event: React.FormEvent) {
    event.preventDefault();
    if (!newAssetForm.assetName.trim()) return;

    const ok = await runRest("/api/assets", {
      body: {
        assetName: newAssetForm.assetName,
        category: newAssetForm.category,
        expirationDate: newAssetForm.expirationDate,
        serial: newAssetForm.serial,
        purchaseCost: newAssetForm.purchaseCost,
      },
    });

    if (ok) setNewAssetForm(emptyNewAsset);
  }

  async function importInventory(file: File) {
    setSaving(true);
    setError("");
    setInventoryImportSummary("");

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/assets/import", {
      method: "POST",
      body: formData,
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(json.error || "Inventory import failed.");
      setSaving(false);
      return false;
    }

    await loadDashboard();
    const skippedCount = Array.isArray(json.skipped) ? json.skipped.length : 0;
    setInventoryImportSummary(
      `Imported ${json.imported || 0} item${json.imported === 1 ? "" : "s"}${
        skippedCount ? `; skipped ${skippedCount} row${skippedCount === 1 ? "" : "s"}` : ""
      }.`
    );
    setSaving(false);
    return true;
  }

  return {
    activeView,
    assetAssignments,
    assistantLoading,
    assistantPrompt,
    assistantReply,
    availableAssets,
    data,
    error,
    filteredRequests,
    handleLogout,
    historyAction,
    historyStatus,
    importInventory,
    inventoryImportSummary,
    loading,
    loggingOut,
    lookups,
    managerCosts,
    myCheckouts,
    myRequests,
    navItems,
    newAssetForm,
    pendingManagerRequests,
    requestAssetAssignments,
    requestCosts,
    requestForm,
    roleAssignments,
    runAssistant,
    runRest,
    saving,
    selectedView,
    setActiveView,
    setAssetAssignments,
    setAssistantPrompt,
    setHistoryAction,
    setHistoryStatus,
    setManagerCosts,
    setNewAssetForm,
    setRequestAssetAssignments,
    setRequestCosts,
    requestFilter,
    setRequestFilter,
    setRequestForm,
    setRoleAssignments,
    submitNewAsset,
    submitNewRequest,
    visibleHistory,
  };
}
