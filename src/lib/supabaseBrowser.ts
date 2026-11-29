import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClientPromise: Promise<SupabaseClient> | null = null;

function readPublicEnv(name: string): string {
  const viteEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : undefined;
  return (viteEnv?.[name] ?? '').trim();
}

export async function getSupabaseBrowserClient(): Promise<SupabaseClient> {
  if (browserClientPromise) {
    return browserClientPromise;
  }

  browserClientPromise = (async () => {
    let url =
      readPublicEnv('VITE_SUPABASE_URL') ||
      readPublicEnv('NEXT_PUBLIC_SUPABASE_URL');
    let anonKey =
      readPublicEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
      readPublicEnv('VITE_SUPABASE_ANON_KEY') ||
      readPublicEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
      readPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');

    if (!url || !anonKey) {
      const res = await fetch('/api/auth/public-config');
      const data = await res.json();
      if (!res.ok || !data?.url || !data?.anonKey) {
        browserClientPromise = null;
        throw new Error(
          data?.error ||
            'Supabase 공개 설정이 비어 있습니다. Settings > Secrets에서 NEXT_PUBLIC_SUPABASE_URL과 공개 키를 확인해 주세요.'
        );
      }
      url = String(data.url).trim();
      anonKey = String(data.anonKey).trim();
    }

    return createClient(url, anonKey, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  })();

  return browserClientPromise;
}
