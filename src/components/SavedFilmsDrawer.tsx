import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FolderOpen,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { ExpressionItem, SceneConfig, StoryboardData } from '../types';

export interface SavedFilmRecord {
  id: string;
  title: string;
  creator_name: string;
  style: string;
  expressions: ExpressionItem[];
  scene: SceneConfig;
  storyboard: StoryboardData;
  word_count: number;
  created_at: string;
}

interface SavedFilmsDrawerProps {
  isOpen: boolean;
  films: SavedFilmRecord[];
  isLoading: boolean;
  error: string | null;
  needsSchema: boolean;
  deletingId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onLoadFilm: (film: SavedFilmRecord) => void;
  onDeleteFilm: (id: string) => void;
}

const SETUP_SQL_SNIPPET = `create table if not exists public.cinephrase_films (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 140),
  creator_name text not null default 'Student' check (char_length(creator_name) <= 80),
  style text not null default '2d-animation',
  expressions jsonb not null default '[]'::jsonb,
  scene jsonb not null default '{}'::jsonb,
  storyboard jsonb not null default '{}'::jsonb,
  word_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.cinephrase_films enable row level security;`;

export const SavedFilmsDrawer: React.FC<SavedFilmsDrawerProps> = ({
  isOpen,
  films,
  isLoading,
  error,
  needsSchema,
  deletingId,
  onClose,
  onRefresh,
  onLoadFilm,
  onDeleteFilm,
}) => {
  const [copiedSql, setCopiedSql] = useState(false);

  if (!isOpen) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL_SNIPPET);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Films Library"
    >
      <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#1E293B]">Saved Films</h2>
            <p className="text-sm text-[#526071]">
              Load or manage your saved 30-second movie English scripts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved films"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8F0] hover:bg-[#F6F8FA] flex items-center justify-center text-[#475569]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#526071]">
              <Loader2 className="w-7 h-7 animate-spin text-[#2F6F6B]" />
              <p className="text-base font-medium">Loading saved films...</p>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-[#FEF7E6] border border-[#F2D399] p-5 space-y-4 text-[#7C4A03]">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-base font-semibold">
                    Supabase setup needed
                  </p>
                  <p className="text-sm leading-relaxed">{error}</p>
                </div>
              </div>

              {needsSchema && (
                <div className="space-y-2.5 pt-2 border-t border-[#F2D399]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#7C4A03]">
                      Paste in Supabase SQL Editor:
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySql}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-white border border-[#E2C282] text-xs font-semibold text-[#7C4A03] hover:bg-[#FFFBF0]"
                    >
                      {copiedSql ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied SQL
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy SQL
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-xs font-mono-tabular bg-white/90 text-[#1E293B] p-3 rounded-xl border border-[#E2C282] overflow-x-auto leading-relaxed">
                    {SETUP_SQL_SNIPPET}
                  </pre>
                </div>
              )}

              <button
                type="button"
                onClick={onRefresh}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E2C282] text-sm font-semibold text-[#7C4A03] hover:bg-[#FFFBF0]"
              >
                Retry Connection
              </button>
            </div>
          ) : films.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-[#526071]">
              <FolderOpen className="w-9 h-9 mx-auto text-[#94A3B8]" />
              <p className="text-base font-semibold text-[#334155]">
                No saved films yet
              </p>
              <p className="text-sm max-w-xs mx-auto">
                Generate a storyboard and click Save Film on the Storyboard or
                Final screen to store it in Supabase.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {films.map((film) => {
                const dateStr = new Date(film.created_at).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric', year: 'numeric' }
                );
                return (
                  <article
                    key={film.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#FAFBFD] p-4 space-y-3"
                  >
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[#1E293B]">
                        {film.title}
                      </h3>
                      <p className="text-xs text-[#64748B] font-mono-tabular">
                        {film.creator_name} · {film.word_count} words ·{' '}
                        {film.style} · {dateStr}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onLoadFilm(film)}
                        className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#2F6F6B] hover:bg-[#245956] text-white text-sm font-semibold transition-colors"
                      >
                        Open Film
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === film.id}
                        onClick={() => onDeleteFilm(film.id)}
                        aria-label={`Delete ${film.title}`}
                        className="min-h-[42px] min-w-[42px] px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#FEF2F2] hover:text-[#B91C1C] hover:border-[#FECACA] text-[#64748B] flex items-center justify-center transition-colors disabled:opacity-50"
                      >
                        {deletingId === film.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
