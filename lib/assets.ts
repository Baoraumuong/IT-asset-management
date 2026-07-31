export type Asset = {
  id: string;
  name: string;
  type: string;
  owner?: string;
  notes?: string;
  createdAt: string;
};

let assets: Asset[] = [
  {
    id: "1",
    name: "Dell Latitude 5420",
    type: "Laptop",
    owner: "Alice",
    notes: "Deployed to marketing team",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    name: "HP ProDesk 600",
    type: "Desktop",
    owner: "Bob",
    notes: "Spare unit",
    createdAt: new Date().toISOString(),
  },
];

export function listAssets(): Asset[] {
  return assets;
}

export function createAsset(data: Partial<Asset>): Asset {
  const id = String(Date.now());
  const asset: Asset = {
    id,
    name: data.name || "Untitled Asset",
    type: data.type || "Unknown",
    owner: data.owner || "",
    notes: data.notes || "",
    createdAt: new Date().toISOString(),
  };
  assets = [asset, ...assets];
  return asset;
}

export function updateAsset(id: string, data: Partial<Asset>): Asset | null {
  const idx = assets.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  assets[idx] = { ...assets[idx], ...data };
  return assets[idx];
}

export function deleteAsset(id: string): boolean {
  const before = assets.length;
  assets = assets.filter((a) => a.id !== id);
  return assets.length < before;
}
