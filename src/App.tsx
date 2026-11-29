import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BeatAudioClip,
  ExpressionItem,
  SceneConfig,
  StepId,
  StoryboardData,
  VisualStyleId,
} from './types';
import { DEFAULT_EXPRESSIONS, DEFAULT_SCENE } from './data/presets';
import { InputScreen } from './components/InputScreen';
import { SceneScreen } from './components/SceneScreen';
import { StoryboardScreen } from './components/StoryboardScreen';
import { VideoScreen } from './components/VideoScreen';
import { FinalScreen } from './components/FinalScreen';
import {
  SavedFilmRecord,
  SavedFilmsDrawer,
} from './components/SavedFilmsDrawer';
import { AuthModal, AuthUser } from './components/AuthModal';
import { AuthLoginCard } from './components/AuthLoginCard';
import { getSupabaseBrowserClient } from './lib/supabaseBrowser';

function extractSafeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.startsWith('https://') ? trimmed : undefined;
}

const STEPS: Array<{ id: StepId; label: string; shortLabel: string }> = [
  { id: 'input', label: '1. Expressions', shortLabel: '1. Input' },
  { id: 'scene', label: '2. Scene', shortLabel: '2. Scene' },
  { id: 'storyboard', label: '3. Storyboard', shortLabel: '3. Script' },
  { id: 'video', label: '4. Video', shortLabel: '4. Video' },
  { id: 'final', label: '5. Final', shortLabel: '5. Final' },
];

async function measureAudioDuration(base64: string, mimeType: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    audio.addEventListener('loadedmetadata', () => {
      resolve(Number.isFinite(audio.duration) ? audio.duration : 4.5);
    });
    audio.addEventListener('error', () => resolve(4.5));
  });
}

export default function App() {
  const [step, setStep] = useState<StepId>('input');
  const [expressions, setExpressions] = useState<ExpressionItem[]>(DEFAULT_EXPRESSIONS);
  const [scene, setScene] = useState<SceneConfig>(DEFAULT_SCENE);
  const [storyboard, setStoryboard] = useState<StoryboardData | null>(null);
  const [beatAudio, setBeatAudio] = useState<Record<string, BeatAudioClip>>({});

  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [regeneratingBeatIdx, setRegeneratingBeatIdx] = useState<number | null>(null);
  const [isGeneratingVoices, setIsGeneratingVoices] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Supabase Saved Films state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savedFilms, setSavedFilms] = useState<SavedFilmRecord[]>([]);
  const [isLoadingFilms, setIsLoadingFilms] = useState(false);
  const [filmsError, setFilmsError] = useState<string | null>(null);
  const [filmsNeedsSchema, setFilmsNeedsSchema] = useState(false);
  const [deletingFilmId, setDeletingFilmId] = useState<string | null>(null);
  const [isSavingFilm, setIsSavingFilm] = useState(false);
  const [saveFilmMessage, setSaveFilmMessage] = useState<string | null>(null);
  const [saveFilmError, setSaveFilmError] = useState<string | null>(null);

  // Supabase Google OAuth state (in-page modal & session sync)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const oauthPopupTimerRef = useRef<number | null>(null);
  const [isAuthPage, setIsAuthPage] = useState(
    () => typeof window !== 'undefined' && window.location.pathname === '/auth'
  );

  const applySession = useCallback((session: Session | null) => {
    if (session?.user) {
      const meta = session.user.user_metadata as Record<string, unknown> | undefined;
      const fullName =
        typeof meta?.full_name === 'string' && meta.full_name.trim()
          ? meta.full_name.trim()
          : typeof meta?.name === 'string' && meta.name.trim()
          ? meta.name.trim()
          : undefined;
      const avatarUrl = extractSafeAvatarUrl(meta?.avatar_url ?? meta?.picture);

      setAuthUser({
        id: session.user.id,
        email: session.user.email ?? '',
        fullName,
        avatarUrl,
      });
      setAuthToken(session.access_token);
      setAuthError(null);
      setAuthLoading(false);
      setAuthModalOpen(false);

      if (typeof window !== 'undefined') {
        const hasOAuthParams =
          window.location.search.includes('code=') ||
          window.location.hash.includes('access_token=');
        if (window.location.pathname === '/auth') {
          window.history.replaceState({}, '', '/');
          setIsAuthPage(false);
        } else if (hasOAuthParams) {
          window.history.replaceState({}, '', window.location.pathname);
        }
      }
    } else {
      setAuthUser(null);
      setAuthToken(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    // Surface OAuth errors returned via top-level redirect URL
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const redirectError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (redirectError) {
        setAuthError(redirectError);
        setAuthModalOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    (async () => {
      try {
        const supabase = await getSupabaseBrowserClient();
        if (!active) return;

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (active) {
            applySession(session);
          }
        });
        unsubscribe = () => subscription.unsubscribe();

        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) {
          setAuthError(error.message || '세션을 확인하지 못했습니다.');
        } else if (data.session) {
          applySession(data.session);
        }
      } catch {
        // Keep app usable even if Supabase env vars are not yet configured
      }
    })();

    const handleOAuthMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as
        | { type?: string; search?: string; hash?: string }
        | undefined;
      if (!payload || payload.type !== 'SUPABASE_OAUTH_CALLBACK') return;

      if (oauthPopupTimerRef.current !== null) {
        window.clearInterval(oauthPopupTimerRef.current);
        oauthPopupTimerRef.current = null;
      }

      const searchParams = new URLSearchParams(String(payload.search || ''));
      const hashParams = new URLSearchParams(
        String(payload.hash || '').replace(/^#/, '')
      );
      const callbackError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');

      if (callbackError) {
        setAuthError(callbackError);
        setAuthLoading(false);
        return;
      }

      try {
        const supabase = await getSupabaseBrowserClient();
        const code = searchParams.get('code');
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setAuthError(error.message || 'Google 로그인을 완료하지 못했습니다.');
          } else if (data.session) {
            applySession(data.session);
          }
        } else if (accessToken && refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            setAuthError(error.message || 'Google 로그인을 완료하지 못했습니다.');
          } else if (data.session) {
            applySession(data.session);
          }
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Google 로그인 처리 중 오류가 발생했습니다.'
        );
      } finally {
        setAuthLoading(false);
      }
    };

    window.addEventListener('message', handleOAuthMessage);

    return () => {
      active = false;
      window.removeEventListener('message', handleOAuthMessage);
      if (oauthPopupTimerRef.current !== null) {
        window.clearInterval(oauthPopupTimerRef.current);
        oauthPopupTimerRef.current = null;
      }
      unsubscribe?.();
    };
  }, [applySession]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const supabase = await getSupabaseBrowserClient();
      let inIframe = false;
      try {
        inIframe = window.self !== window.top;
      } catch {
        inIframe = true;
      }

      if (inIframe) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
            skipBrowserRedirect: true,
          },
        });
        if (error) {
          throw new Error(error.message || 'Google 로그인을 시작하지 못했습니다.');
        }
        if (!data?.url) {
          throw new Error('Google 로그인 URL을 생성하지 못했습니다.');
        }

        const popup = window.open(
          data.url,
          'cinephrase_google_oauth',
          'width=520,height=660'
        );
        if (!popup) {
          setAuthError(
            '팝업이 차단되었습니다. 브라우저 팝업 차단을 해제한 뒤 다시 시도해 주세요.'
          );
          setAuthLoading(false);
          return;
        }

        if (oauthPopupTimerRef.current !== null) {
          window.clearInterval(oauthPopupTimerRef.current);
        }
        oauthPopupTimerRef.current = window.setInterval(() => {
          if (popup.closed) {
            if (oauthPopupTimerRef.current !== null) {
              window.clearInterval(oauthPopupTimerRef.current);
              oauthPopupTimerRef.current = null;
            }
            setAuthLoading(false);
          }
        }, 400);
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (error) {
          throw new Error(error.message || 'Google 로그인을 시작하지 못했습니다.');
        }
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google 로그인 중 문제가 발생했습니다.'
      );
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const supabase = await getSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Clear local session state even if network sign-out fails
    } finally {
      setAuthUser(null);
      setAuthToken(null);
      setAuthError(null);
    }
  };

  const validExpressions = useMemo(
    () =>
      expressions.filter(
        (e) => e.expression.trim().length > 0 && e.movie.trim().length > 0
      ),
    [expressions]
  );

  const uniqueMoviesCount = useMemo(() => {
    const set = new Set(validExpressions.map((e) => e.movie.trim().toLowerCase()));
    return set.size;
  }, [validExpressions]);

  const inputIsValid = validExpressions.length >= 5 && uniqueMoviesCount >= 2;

  const canNavigateTo = (target: StepId): boolean => {
    if (target === 'input') return true;
    if (target === 'scene') return inputIsValid;
    if (target === 'storyboard' || target === 'video' || target === 'final') {
      return inputIsValid && storyboard !== null;
    }
    return false;
  };

  const generateStoryboard = async () => {
    setApiError(null);
    setIsGeneratingStoryboard(true);
    try {
      const res = await fetch('/api/storyboard/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expressions: validExpressions,
          scene,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate storyboard.');
      }
      setStoryboard(data.storyboard);
      // Clear previous audio clips since script changed
      setBeatAudio({});
      setStep('storyboard');
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Could not generate storyboard.'
      );
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const regenerateSingleBeat = async (beatIndex: number, customNote?: string) => {
    if (!storyboard) return;
    setApiError(null);
    setRegeneratingBeatIdx(beatIndex);
    try {
      const res = await fetch('/api/storyboard/regenerate-beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beatIndex,
          expressions: validExpressions,
          scene,
          currentStoryboard: storyboard,
          customNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to regenerate beat.');
      }

      const updatedBeats = storyboard.beats.map((b, idx) =>
        idx === beatIndex ? data.beat : b
      );
      setStoryboard({ ...storyboard, beats: updatedBeats });

      // Clear audio only for this regenerated beat
      const targetId = storyboard.beats[beatIndex].id;
      setBeatAudio((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Could not regenerate this beat.'
      );
    } finally {
      setRegeneratingBeatIdx(null);
    }
  };

  const generateSingleBeatVoice = useCallback(
    async (
      targetStoryboard: StoryboardData,
      beatIndex: number,
      currentScene: SceneConfig
    ) => {
      const beat = targetStoryboard.beats[beatIndex];
      if (!beat) return;

      const voiceName = beat.speaker === 'A' ? currentScene.voiceA : currentScene.voiceB;
      const emotion =
        beat.speaker === 'A'
          ? beat.visualDirection.emotionA
          : beat.visualDirection.emotionB;
      const stylePrompt = `Natural, clear, friendly university student speaking everyday English with a warm ${emotion} tone at a steady, easy-to-follow pace.`;

      setBeatAudio((prev) => ({
        ...prev,
        [beat.id]: {
          beatId: beat.id,
          audioBase64: '',
          mimeType: 'audio/wav',
          audioUrl: '',
          durationSec: 4.5,
          status: 'loading',
        },
      }));

      try {
        const res = await fetch('/api/tts/beat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: beat.englishLine,
            voiceName,
            stylePrompt,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Voice generation failed.');
        }

        const mimeType = data.mimeType || 'audio/wav';
        const durationSec = await measureAudioDuration(data.audioBase64, mimeType);
        const audioUrl = `data:${mimeType};base64,${data.audioBase64}`;

        setBeatAudio((prev) => ({
          ...prev,
          [beat.id]: {
            beatId: beat.id,
            audioBase64: data.audioBase64,
            mimeType,
            audioUrl,
            durationSec,
            status: 'ready',
          },
        }));
      } catch (err) {
        setBeatAudio((prev) => ({
          ...prev,
          [beat.id]: {
            beatId: beat.id,
            audioBase64: '',
            mimeType: 'audio/wav',
            audioUrl: '',
            durationSec: 4.5,
            status: 'error',
            error: err instanceof Error ? err.message : 'Voice generation failed.',
          },
        }));
      }
    },
    []
  );

  const generateAllVoices = useCallback(
    async (targetStoryboard: StoryboardData, forceAll = false) => {
      setIsGeneratingVoices(true);
      try {
        for (let i = 0; i < targetStoryboard.beats.length; i++) {
          const b = targetStoryboard.beats[i];
          if (!forceAll && beatAudio[b.id]?.status === 'ready') continue;
          await generateSingleBeatVoice(targetStoryboard, i, scene);
        }
      } finally {
        setIsGeneratingVoices(false);
      }
    },
    [beatAudio, generateSingleBeatVoice, scene]
  );

  const handleEnterVideoStep = () => {
    setStep('video');
    if (storyboard) {
      const missingAny = storyboard.beats.some(
        (b) => beatAudio[b.id]?.status !== 'ready'
      );
      if (missingAny) {
        void generateAllVoices(storyboard, false);
      }
    }
  };

  const handleUpdateStoryboard = (next: StoryboardData) => {
    // Invalidate voice clips for beats whose English line changed
    if (storyboard) {
      setBeatAudio((prev) => {
        const updated = { ...prev };
        next.beats.forEach((b, i) => {
          if (storyboard.beats[i]?.englishLine !== b.englishLine) {
            delete updated[b.id];
          }
        });
        return updated;
      });
    }
    setStoryboard(next);
  };

  const handleResetProject = () => {
    setStoryboard(null);
    setBeatAudio({});
    setApiError(null);
    setSaveFilmMessage(null);
    setSaveFilmError(null);
    setStep('input');
  };

  const fetchSavedFilms = useCallback(async () => {
    setIsLoadingFilms(true);
    setFilmsError(null);
    setFilmsNeedsSchema(false);
    try {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/films', { headers });
      const data = await res.json();
      if (!res.ok) {
        setFilmsNeedsSchema(Boolean(data.needsSchema));
        throw new Error(data.error || 'Could not load saved films.');
      }
      setSavedFilms(Array.isArray(data.films) ? data.films : []);
    } catch (err) {
      setFilmsError(
        err instanceof Error ? err.message : 'Could not load saved films.'
      );
    } finally {
      setIsLoadingFilms(false);
    }
  }, [authToken]);

  const handleOpenSavedFilms = () => {
    setDrawerOpen(true);
    void fetchSavedFilms();
  };

  const handleSaveCurrentFilm = async () => {
    if (!storyboard) return;
    setIsSavingFilm(true);
    setSaveFilmMessage(null);
    setSaveFilmError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/films', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: storyboard.title,
          creatorName: scene.creatorName.trim() || 'Student',
          style: scene.style,
          expressions: validExpressions,
          scene,
          storyboard,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsSchema) {
          setFilmsNeedsSchema(true);
          setFilmsError(data.error);
          setDrawerOpen(true);
        }
        throw new Error(data.error || 'Could not save film.');
      }
      setSaveFilmMessage('Saved to your Supabase film library!');
    } catch (err) {
      setSaveFilmError(
        err instanceof Error ? err.message : 'Could not save film.'
      );
    } finally {
      setIsSavingFilm(false);
    }
  };

  const handleLoadSavedFilm = (film: SavedFilmRecord) => {
    if (Array.isArray(film.expressions) && film.expressions.length > 0) {
      setExpressions(film.expressions);
    }
    if (film.scene && typeof film.scene === 'object') {
      setScene({ ...DEFAULT_SCENE, ...film.scene });
    }
    if (film.storyboard && Array.isArray(film.storyboard.beats)) {
      setStoryboard(film.storyboard);
      setBeatAudio({});
      setStep('storyboard');
    }
    setSaveFilmMessage(null);
    setSaveFilmError(null);
    setDrawerOpen(false);
  };

  const handleDeleteSavedFilm = async (id: string) => {
    setDeletingFilmId(id);
    try {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(`/api/films/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete film.');
      }
      setSavedFilms((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setFilmsError(
        err instanceof Error ? err.message : 'Could not delete film.'
      );
    } finally {
      setDeletingFilmId(null);
    }
  };

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] text-[#1E293B] flex flex-col items-center justify-center p-4 sm:p-6">
        <AuthLoginCard
          variant="page"
          isLoading={authLoading}
          error={authError}
          onGoogleLogin={() => void handleGoogleLogin()}
          onBackToMain={() => {
            window.history.pushState({}, '', '/');
            setIsAuthPage(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#1E293B] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setStep('input')}
            className="font-display text-xl font-extrabold tracking-tight text-[#1E293B] hover:text-[#2F6F6B] transition-colors whitespace-nowrap shrink-0"
          >
            CinePhrase
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Workflow steps"
            className="hidden md:flex items-center gap-6 text-sm font-semibold"
          >
            {STEPS.map((s) => {
              const active = step === s.id;
              const enabled = canNavigateTo(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!enabled}
                  onClick={() => {
                    if (s.id === 'video') {
                      handleEnterVideoStep();
                    } else {
                      setStep(s.id);
                    }
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#2F6F6B] text-[#2F6F6B]'
                      : enabled
                      ? 'border-transparent text-[#526071] hover:text-[#1E293B]'
                      : 'border-transparent text-[#CBD5E1] cursor-not-allowed'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Right-side actions with in-page Login link (no page navigation) */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={handleOpenSavedFilms}
              className="text-sm font-semibold text-[#526071] hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0"
            >
              Saved Films
            </button>

            {authUser ? (
              <div className="flex items-center gap-3 shrink-0">
                <div
                  className="flex items-center gap-2.5 min-w-0"
                  title={authUser.email}
                >
                  {authUser.avatarUrl ? (
                    <img
                      src={authUser.avatarUrl}
                      alt={authUser.fullName || authUser.email}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full border border-[#E2E8F0] object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#EBF4F3] text-[#164240] text-xs font-bold flex items-center justify-center shrink-0">
                      {(authUser.fullName || authUser.email || 'U')
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  )}
                  <div className="hidden sm:flex flex-col leading-tight min-w-0 max-w-[170px]">
                    <span className="text-sm font-semibold text-[#1E293B] truncate">
                      {authUser.fullName || authUser.email}
                    </span>
                    {authUser.fullName && authUser.email && (
                      <span className="text-xs text-[#64748B] truncate">
                        {authUser.email}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F6F8FA] text-[#1E293B] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <a
                href="#login"
                onClick={(e) => {
                  e.preventDefault();
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl bg-[#2F6F6B] hover:bg-[#245956] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                로그인
              </a>
            )}
          </div>
        </div>

        {/* Compact mobile step row (keeps total sticky height <= 15% mobile viewport) */}
        <nav
          aria-label="Mobile workflow steps"
          className="md:hidden border-t border-[#EDF2F7] px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto bg-white"
        >
          {STEPS.map((s) => {
            const active = step === s.id;
            const enabled = canNavigateTo(s.id);
            return (
              <button
                key={s.id}
                type="button"
                disabled={!enabled}
                onClick={() => {
                  if (s.id === 'video') {
                    handleEnterVideoStep();
                  } else {
                    setStep(s.id);
                  }
                }}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#EBF4F3] text-[#164240]'
                    : enabled
                    ? 'text-[#526071]'
                    : 'text-[#CBD5E1] cursor-not-allowed'
                }`}
              >
                {s.shortLabel}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {step === 'input' && (
          <InputScreen
            expressions={expressions}
            onChange={setExpressions}
            onNext={() => setStep('scene')}
          />
        )}

        {step === 'scene' && (
          <SceneScreen
            scene={scene}
            expressionCount={validExpressions.length}
            movieCount={uniqueMoviesCount}
            isGenerating={isGeneratingStoryboard}
            error={apiError}
            onChange={setScene}
            onBack={() => setStep('input')}
            onGenerateStoryboard={generateStoryboard}
          />
        )}

        {step === 'storyboard' && storyboard && (
          <StoryboardScreen
            storyboard={storyboard}
            expressions={validExpressions}
            regeneratingBeatIndex={regeneratingBeatIdx}
            error={apiError}
            onUpdateStoryboard={handleUpdateStoryboard}
            onRegenerateBeat={regenerateSingleBeat}
            onRegenerateAll={generateStoryboard}
            isRegeneratingAll={isGeneratingStoryboard}
            onBack={() => setStep('scene')}
            onNext={handleEnterVideoStep}
          />
        )}

        {step === 'video' && storyboard && (
          <VideoScreen
            storyboard={storyboard}
            scene={scene}
            beatAudio={beatAudio}
            isGeneratingVoices={isGeneratingVoices}
            onChangeStyle={(nextStyle: VisualStyleId) =>
              setScene((prev) => ({ ...prev, style: nextStyle }))
            }
            onGenerateAllVoices={() => void generateAllVoices(storyboard, true)}
            onRegenerateBeatVoice={(idx) =>
              void generateSingleBeatVoice(storyboard, idx, scene)
            }
            onBack={() => setStep('storyboard')}
            onNext={() => setStep('final')}
          />
        )}

        {step === 'final' && storyboard && (
          <FinalScreen
            storyboard={storyboard}
            scene={scene}
            expressions={validExpressions}
            beatAudio={beatAudio}
            isSavingFilm={isSavingFilm}
            saveFilmMessage={saveFilmMessage}
            saveFilmError={saveFilmError}
            onSaveFilm={() => void handleSaveCurrentFilm()}
            onUpdateCreatorName={(name) =>
              setScene((prev) => ({ ...prev, creatorName: name }))
            }
            onBack={() => setStep('video')}
            onStartNewFilm={handleResetProject}
          />
        )}
      </main>

      <SavedFilmsDrawer
        isOpen={drawerOpen}
        films={savedFilms}
        isLoading={isLoadingFilms}
        error={filmsError}
        needsSchema={filmsNeedsSchema}
        deletingId={deletingFilmId}
        onClose={() => setDrawerOpen(false)}
        onRefresh={() => void fetchSavedFilms()}
        onLoadFilm={handleLoadSavedFilm}
        onDeleteFilm={(id) => void handleDeleteSavedFilm(id)}
      />

      <AuthModal
        isOpen={authModalOpen}
        isLoading={authLoading}
        error={authError}
        onGoogleLogin={() => void handleGoogleLogin()}
        onClose={() => {
          setAuthError(null);
          setAuthModalOpen(false);
        }}
      />

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-[#64748B]">
          <span>CinePhrase · Everyday Movie English Short-Film Studio</span>
          <span>
            Made with Google AI Studio · Script by{' '}
            {scene.creatorName.trim() || 'Your Name'}
          </span>
        </div>
      </footer>
    </div>
  );
}
