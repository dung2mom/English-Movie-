import { createBrowserClient } from '@supabase/ssr';

function getPublicEnv(name: string): string {
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : undefined;

  const nodeEnv =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : undefined;

  return (viteEnv?.[name] ?? nodeEnv?.[name] ?? '').trim();
}

export function createClient() {
  const supabaseUrl =
    getPublicEnv('NEXT_PUBLIC_SUPABASE_URL') ||
    getPublicEnv('VITE_SUPABASE_URL');

  const supabaseKey =
    getPublicEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
    getPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
    getPublicEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
    getPublicEnv('VITE_SUPABASE_ANON_KEY');

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Missing Supabase client environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    );
  }

  return createBrowserClient(supabaseUrl, supabaseKey);
}
