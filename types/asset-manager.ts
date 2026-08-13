import type { Tables } from "@/database.types";

export type Asset = Tables<"assets">;
export type AssetRequest = Tables<"asset_requests">;
export type AssetHistory = Tables<"asset_history">;
export type Checkout = Tables<"checkout_assets">;
export type Profile = Tables<"users">;
export type Role = "user" | "admin" | "manager";
export type AssetStatus =
  | "deployed"
  | "ready to deploy"
  | "out for repair"
  | "out for diagnostics";
export type DashboardView =
  | "new_request"
  | "checked_out"
  | "request_history"
  | "activity_history"
  | "admin_queue"
  | "purchase_approvals"
  | "role_assignments"
  | "inventory";

export type DashboardData = {
  profile: Profile;
  role: Role;
  assets: Asset[];
  requests: AssetRequest[];
  history: AssetHistory[];
  checkouts: Checkout[];
  users: Profile[];
};

export type NewRequestFormState = {
  assetName: string;
  category: string;
  estimatedCost: string;
  reason: string;
};

export type NewAssetFormState = {
  assetName: string;
  category: string;
  expirationDate: string;
  serial: string;
  purchaseCost: string;
};
