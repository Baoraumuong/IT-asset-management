"use client";

import React, { useEffect, useState } from "react";

type Asset = {
  id: string;
  name: string;
  type: string;
  owner?: string;
  notes?: string;
  createdAt: string;
};

export default function AssetManager() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", type: "", owner: "" });

  async function fetchAssets() {
    setLoading(true);
    const res = await fetch("/api/assets");
    const data = await res.json();
    setAssets(data || []);
    setLoading(false);
  }

  useEffect(() => {
    fetchAssets();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name) return;
    await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ name: "", type: "", owner: "" });
    fetchAssets();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/assets?id=${id}`, { method: "DELETE" });
    fetchAssets();
  }

  return (
    <div>
      <form onSubmit={handleAdd} className="mb-4 flex gap-2">
        <input
          className="flex-1 rounded border px-3 py-2"
          placeholder="Asset name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="w-40 rounded border px-3 py-2"
          placeholder="Type (Laptop, Router)"
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value })}
        />
        <input
          className="w-40 rounded border px-3 py-2"
          placeholder="Owner"
          value={form.owner}
          onChange={(e) => setForm({ ...form, owner: e.target.value })}
        />
        <button className="rounded bg-slate-800 px-4 py-2 text-white" type="submit">
          Add
        </button>
      </form>

      {loading ? (
        <div>Loading...</div>
      ) : assets.length ? (
        <ul className="space-y-2">
          {assets.map((a) => (
            <li
              key={a.id}
              className="flex items-center justify-between rounded border px-3 py-2"
            >
              <div>
                <div className="font-medium">{a.name}</div>
                <div className="text-sm text-zinc-500">{a.type} — {a.owner}</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => navigator.clipboard?.writeText(a.id)}
                  className="text-sm text-zinc-600"
                >
                  Copy ID
                </button>
                <button
                  onClick={() => handleDelete(a.id)}
                  className="rounded bg-red-600 px-3 py-1 text-sm text-white"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-sm text-zinc-500">No assets yet — add one above.</div>
      )}
    </div>
  );
}
