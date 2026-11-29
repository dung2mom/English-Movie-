import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClientPromise: Promise<SupabaseClient> | null = null;

function readBuildTimeSupabaseConfig(): { url: string; anonKey: string } {
  // Use direct static import.meta.env property accesses so Vite statically
  // replaces them in production builds (e.g. Vercel).
  const url = String(
    import.meta.env.VITE_SUPABASE_URL ||
      import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
      ''
  ).trim();

  const anonKey = String(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.VITE_SUPABASE_ANON_KEY ||
      import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      ''
  ).trim();

  return { url, anonKey };
}

export async function getSupabaseBrowserClient(): Promise<SupabaseClient> {
  if (browserClientPromise) {
    return browserClientPromise;
  }

  browserClientPromise = (async () => {
    try {
      let { url, anonKey } = readBuildTimeSupabaseConfig();

      if (!url || !anonKey) {
        const res = await fetch('/api/auth/public-config', {
          headers: { Accept: 'application/json' },
        });
        const contentType = res.headers.get('content-type') || '';
        const rawText = await res.text();

        let data: { url?: string; anonKey?: string; error?: string } | null = null;
        if (contentType.includes('application/json') && rawText) {
          try {
            data = JSON.parse(rawText);
          } catch {
            data = null;
          }
        }

        if (!res.ok || !data?.url || !data?.anonKey) {
          throw new Error(
            data?.error ||
              'Supabase 공개 설정을 불러오지 못했습니다. 배포 환경변수에 NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY(또는 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)가 설정되어 있는지 확인해 주세요.'
          );
        }

        url = String(data.url).trim();
        anonKey = String(data.anonKey).trim();
      }

      if (!url.startsWith('https://')) {
        throw new Error('Supabase URL 형식이 올바르지 않습니다.');
      }

      return createClient(url, anonKey, {
        auth: {
          flowType: 'pkce',
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      });
    } catch (err) {
      // Never cache a failed initialization promise so subsequent clicks can retry
      browserClientPromise = null;
      throw err;
    }
  })();

  return browserClientPromise;
}
