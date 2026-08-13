import type {
  AssetStatus,
  DashboardView,
  NewAssetFormState,
  NewRequestFormState,
  Role,
} from "@/types/asset-manager";

export const categories = [
  "Laptop",
  "Desktop",
  "Software",
  "Network",
  "Accessories",
  "Mobile",
  "Other",
];

export const requestTypes = {
  new_resource: "New resource",
  check_in: "Check in",
  replace_broken: "Broken item",
  purchase: "Purchase",
} as Record<string, string>;

export const historyActions = {
  request_new_resource: "Requested new resource",
  request_available_asset: "Requested available item",
  request_check_in: "Requested check-in",
  report_broken: "Reported broken",
  report_lost: "Reported lost",
  accept_request_checkout: "Accepted request",
  checkout_asset: "Checked out item",
  complete_check_in: "Completed check-in",
  check_in_asset: "Checked in item",
  update_asset_status: "Updated item status",
  reject_request: "Rejected request",
  pass_purchase_request: "Passed to manager",
  assign_role: "Assigned role",
  approve_purchase: "Approved purchase",
  create_asset: "Created item",
  delete_asset: "Removed item",
} as Record<string, string>;

export const roleOptions: Role[] = ["user", "admin", "manager"];

export const assetStatusOptions: AssetStatus[] = [
  "deployed",
  "ready to deploy",
  "out for repair",
  "out for diagnostics",
];

export const inventoryPageSize = 10;

export const roleNavItems: Record<Role, { id: DashboardView; label: string }[]> = {
  user: [
    { id: "checked_out", label: "My assets" },
    { id: "new_request", label: "New Request" },
    { id: "request_history", label: "History" },
  ],
  admin: [
    { id: "inventory", label: "Inventory" },
    { id: "admin_queue", label: "Request Queue" },
    { id: "activity_history", label: "History" },
  ],
  manager: [
    { id: "inventory", label: "Inventory" },
    { id: "purchase_approvals", label: "Purchases" },
    { id: "role_assignments", label: "Users" },
    { id: "activity_history", label: "History" },
  ],
};

export const statusStyles: Record<string, string> = {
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

export const emptyNewRequest: NewRequestFormState = {
  assetName: "",
  category: "Laptop",
  estimatedCost: "",
  reason: "",
};

export const emptyNewAsset: NewAssetFormState = {
  assetName: "",
  category: "Laptop",
  expirationDate: "",
  serial: "",
  purchaseCost: "",
};
