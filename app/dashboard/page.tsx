"use client";

import AssetManager from "@/components/AssetManager";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 p-6 font-sans">
      <main className="mx-auto max-w-4xl rounded-md bg-green-400 p-6 shadow-sm ">
        <h1 className="mb-4 text-2xl font-semibold">Simple IT Asset Manager</h1>
        <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
          Manage a small list of IT assets (in-memory demo). Add, list, and delete assets.
        </p>
        <AssetManager />
      </main>
    </div>
  );
}
