import React, { useEffect } from 'react';
import { AuthLoginCard } from './AuthLoginCard';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}

interface AuthModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onGoogleLogin: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  isLoading,
  error,
  onClose,
  onGoogleLogin,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <AuthLoginCard
        variant="modal"
        isLoading={isLoading}
        error={error}
        onClose={onClose}
        onGoogleLogin={onGoogleLogin}
      />
    </div>
  );
};
