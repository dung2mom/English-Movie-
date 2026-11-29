interface VercelLikeRequest {
  method?: string;
}

interface VercelLikeResponse {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

/**
 * Vercel serverless fallback for GET /api/auth/public-config.
 * Strictly exposes ONLY public Supabase URL and publishable/anon key —
 * NEVER exposes SUPABASE_SERVICE_ROLE_KEY.
 */
export default function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse
) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader?.('Cache-Control', 'no-store');

  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();

  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !anonKey) {
    return res.status(503).json({
      error:
        'Supabase 공개 환경변수가 설정되지 않았습니다. NEXT_PUBLIC_SUPABASE_URL과 공개 키(NEXT_PUBLIC_SUPABASE_ANON_KEY 또는 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)를 확인해 주세요.',
    });
  }

  if (!url.startsWith('https://')) {
    return res.status(500).json({
      error: 'Supabase URL 형식이 올바르지 않습니다.',
    });
  }

  return res.status(200).json({ url, anonKey });
}
