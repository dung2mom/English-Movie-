import React from 'react';
import { AlertCircle, ArrowLeft, Loader2, X } from 'lucide-react';

interface AuthLoginCardProps {
  variant?: 'modal' | 'page';
  isLoading?: boolean;
  error?: string | null;
  onClose?: () => void;
  onBackToMain?: () => void;
  onGoogleLogin: () => void;
}

const GoogleLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.28A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l3.99-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const AuthLoginCard: React.FC<AuthLoginCardProps> = ({
  variant = 'modal',
  isLoading = false,
  error = null,
  onClose,
  onBackToMain,
  onGoogleLogin,
}) => {
  return (
    <div className="w-full max-w-md bg-white rounded-3xl border border-[#E2E8F0] shadow-xl overflow-hidden">
      {/* Top Bar */}
      <div className="px-7 pt-7 pb-4 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-extrabold tracking-tight text-[#2F6F6B]">
          CinePhrase
        </span>

        {variant === 'modal' && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="로그인 팝업 닫기"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8F0] hover:bg-[#F6F8FA] flex items-center justify-center text-[#526071] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        ) : onBackToMain ? (
          <button
            type="button"
            onClick={onBackToMain}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-sm font-semibold text-[#526071] hover:text-[#1E293B] hover:bg-[#F6F8FA] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            메인으로
          </button>
        ) : null}
      </div>

      {/* Main Content */}
      <div className="px-7 pt-2 pb-8 space-y-7">
        <div className="space-y-2.5">
          <h2
            id="auth-modal-title"
            className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1E293B] leading-snug"
          >
            Google 계정으로 시작하기
          </h2>
          <p className="text-base text-[#526071] leading-relaxed">
            영화 속 영어 표현과 30초 애니메이션 대본을 내 계정에 안전하게
            저장하고 언제든 이어서 만들 수 있어요.
          </p>
        </div>

        {/* Single Google OAuth Login Button */}
        <div className="space-y-4">
          <button
            type="button"
            disabled={isLoading}
            onClick={onGoogleLogin}
            className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl border border-[#CBD5E1] bg-white hover:bg-[#F6F8FA] active:scale-[0.99] text-[#1E293B] text-base font-bold shadow-xs flex items-center justify-center gap-3 transition-all disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#2F6F6B] shrink-0" />
                <span className="whitespace-nowrap">Google 로그인 연결 중...</span>
              </>
            ) : (
              <>
                <GoogleLogo className="w-5 h-5 shrink-0" />
                <span className="whitespace-nowrap">Google로 계속하기</span>
              </>
            )}
          </button>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3.5 text-sm text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Calm unboxed note */}
        <div className="pt-5 border-t border-[#EDF2F7] space-y-1.5 text-sm text-[#64748B]">
          <p>
            별도의 회원가입 없이 Google 계정 하나로 바로 시작할 수 있습니다.
          </p>
          <p className="text-xs text-[#94A3B8]">
            CinePhrase · Everyday Movie English Short-Film Studio
          </p>
        </div>
      </div>
    </div>
  );
};
