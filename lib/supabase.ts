import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null | undefined;
let warnedAboutMissingConfig = false;

/**
 * Returns a server-only Supabase client. The service-role key bypasses RLS,
 * so this module must never be imported from a client component. The
 * `server-only` import above turns that mistake into a build error.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    if (!warnedAboutMissingConfig) {
      console.warn(
        "[supabase] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set. " +
          "Saved showings and cached weather are disabled.",
      );
      warnedAboutMissingConfig = true;
    }
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        "X-Client-Info": "showing-day-planner",
      },
    },
  });

  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}
