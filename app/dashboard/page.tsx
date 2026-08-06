"use client";

import AssetManager from "@/components/AssetManager";

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-zinc-100 px-4 py-6 font-sans text-zinc-950 sm:px-6 lg:px-8">
      <main className="mx-auto max-w-7xl">
        <AssetManager />
      </main>
    </div>
  );
}
