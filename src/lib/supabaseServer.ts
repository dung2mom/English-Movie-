import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedKeyFingerprint = '';

export function isSupabaseConfigured(): boolean {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  return Boolean(url && key);
}

export function getSupabaseServerClient(): SupabaseClient {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  if (!url || !key) {
    throw new Error(
      'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) in Settings > Secrets.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be a valid https:// URL.');
  }
  if (parsedUrl.protocol !== 'https:') {
    throw new Error('SUPABASE_URL must use https://.');
  }

  const fingerprint = `${url}:${key.length}`;
  if (!cachedClient || cachedKeyFingerprint !== fingerprint) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKeyFingerprint = fingerprint;
  }

  return cachedClient;
}

export function getSupabaseAuthClient(accessToken?: string): SupabaseClient {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const publicKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (!url || !publicKey) {
    throw new Error(
      'Supabase 인증 환경변수가 설정되지 않았습니다. Settings > Secrets에서 Supabase 키를 확인해 주세요.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be a valid https:// URL.');
  }
  if (parsedUrl.protocol !== 'https:') {
    throw new Error('SUPABASE_URL must use https://.');
  }

  return createClient(url, publicKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(accessToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export function sanitizeSupabaseError(err: unknown): {
  status: number;
  message: string;
  needsSchema?: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Supabase is not configured')) {
    return { status: 503, message: raw };
  }
  if (
    raw.includes('Could not find the table') ||
    raw.includes('relation "public.cinephrase_films" does not exist') ||
    raw.includes('42P01') ||
    raw.includes('PGRST205')
  ) {
    return {
      status: 503,
      needsSchema: true,
      message:
        'The cinephrase_films table does not exist yet in Supabase. Run the setup SQL in your Supabase SQL Editor.',
    };
  }
  if (raw.includes('JWT') || raw.includes('Invalid API key') || raw.includes('401')) {
    return {
      status: 401,
      message:
        'Supabase rejected the configured API key. Please check your credentials in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: 'Could not complete the Supabase request. Please try again.',
  };
}
