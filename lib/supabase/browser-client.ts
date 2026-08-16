"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/database.types";
import { getSupabasePublicEnvironment } from "@/lib/supabase/env";

let client: SupabaseClient<Database> | null = null;

export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (client) {
    return client;
  }

  const { supabaseUrl, supabaseAnonKey } = getSupabasePublicEnvironment();

  client = createBrowserClient<Database>(
    supabaseUrl,
    supabaseAnonKey
  );

  return client;
}
