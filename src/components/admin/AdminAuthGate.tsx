import React, { useState } from 'react';
import { ShieldCheck, LogOut, ExternalLink } from 'lucide-react';
import { getAdminAuthDiagnosticMessage } from '../../utils/adminAuth';

interface AdminAuthGateProps {
  isAuthReady: boolean;
  currentUser: { email: string | null } | null;
  adminAuthStatus: string;
  adminAuthMessage?: string | null;
  retryAdminVerification: () => Promise<void>;
  signInWithGoogle: (useRedirect?: boolean) => Promise<void>;
  signOutUser: () => Promise<void>;
  onNavigateStorefront: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  isAuthReady,
  currentUser,
  adminAuthStatus,
  adminAuthMessage = null,
  retryAdminVerification,
  signInWithGoogle,
  signOutUser,
  onNavigateStorefront,
}) => {
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  if (!isAuthReady) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center bg-[#FAF7F1] px-4">
        <div className="bg-white rounded-2xl border border-[#E3DBCD] p-10 text-center max-w-md w-full shadow-xs">
          <div className="w-10 h-10 border-2 border-[#0F354D] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-serif font-bold text-[#0F354D]">
            Verifying Staff Credentials...
          </p>
        </div>
      </div>
    );
  }

  const diagnostic = getAdminAuthDiagnosticMessage(
    currentUser ? (adminAuthStatus as any) : 'unauthenticated',
    currentUser?.email
  );
  const canRetryVerification =
    Boolean(currentUser) &&
    (adminAuthStatus === 'permission_denied' ||
      adminAuthStatus === 'backend_error' ||
      adminAuthStatus === 'invalid_token');

  const handleGoogleSignIn = async (useRedirect = false) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle(useRedirect);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Sign-in failed. Please allow popups or try the redirect option below.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-[#FAF7F1] px-4 py-12">
      <div className="bg-white rounded-2xl border border-[#E3DBCD] p-8 sm:p-10 max-w-md w-full shadow-lg text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#0F354D] text-[#D9AA62] flex items-center justify-center mx-auto shadow-sm">
          <ShieldCheck className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8A6123] block">
            Protected Staff Portal
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F354D]">
            {diagnostic.title}
          </h1>
          <p className="text-xs text-[#526372] leading-relaxed">{diagnostic.description}</p>
        </div>

        {(authError || adminAuthMessage) && (
          <div
            role="alert"
            className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 text-left"
          >
            {authError || adminAuthMessage}
          </div>
        )}

        <div className="space-y-3">
          {canRetryVerification && (
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                setAuthLoading(true);
                try {
                  await retryAdminVerification();
                } finally {
                  setAuthLoading(false);
                }
              }}
              disabled={authLoading}
              className="w-full py-3 bg-[#FAF7F1] hover:bg-[#F1ECE2] border border-[#E3DBCD] text-[#0F354D] text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              {authLoading ? 'Retrying...' : 'Retry Verification'}
            </button>
          )}

          {currentUser ? (
            <button
              type="button"
              onClick={signOutUser}
              className="w-full py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center space-x-2 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
              <span>Sign Out &amp; Switch Account</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleGoogleSignIn(false)}
                disabled={authLoading}
                className="w-full py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center space-x-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
                <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleGoogleSignIn(true)}
                disabled={authLoading}
                className="w-full py-2.5 text-[11px] font-semibold text-[#0F354D] hover:underline flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-50"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Popup blocked? Try Google Redirect Sign-In</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onNavigateStorefront}
            className="w-full py-3 bg-[#FAF7F1] border border-[#E3DBCD] text-xs font-bold text-[#15222E] rounded-xl hover:bg-[#F1ECE2] transition-all cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    </div>
  );
};
