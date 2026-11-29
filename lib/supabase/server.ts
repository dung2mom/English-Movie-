import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

function getRequiredServerUrl(): string {
  const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    ''
  ).trim();

  if (!supabaseUrl) {
    throw new Error(
      'Missing Supabase URL environment variable: NEXT_PUBLIC_SUPABASE_URL.'
    );
  }

  return supabaseUrl;
}

export function createClient(cookies?: CookieMethodsServer) {
  const supabaseUrl = getRequiredServerUrl();
  const supabaseKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ''
  ).trim();

  if (!supabaseKey) {
    throw new Error(
      'Missing Supabase public key environment variable: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }

  const cookieMethods: CookieMethodsServer = cookies ?? {
    getAll() {
      return [];
    },
    setAll() {
      // No-op when called outside a request/response cookie context
    },
  };

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: cookieMethods,
  });
}

export function createAdminClient() {
  const supabaseUrl = getRequiredServerUrl();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (!serviceRoleKey) {
    throw new Error(
      'Missing Supabase server environment variable: SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
