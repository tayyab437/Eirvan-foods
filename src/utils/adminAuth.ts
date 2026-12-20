export type AdminAuthStatus =
  | 'checking'
  | 'unauthenticated'
  | 'authorized'
  | 'missing_admin_doc'
  | 'inactive_admin'
  | 'invalid_role'
  | 'email_unverified'
  | 'permission_denied'
  | 'invalid_token'
  | 'backend_error';

export interface AdminAuthDiagnostic {
  status: AdminAuthStatus;
  message: string | null;
  source: 'backend' | 'firestore' | 'none';
}

export const ALLOWED_ADMIN_ROLES = ['admin', 'super_admin', 'superadmin'] as const;

export function evaluateAdminDocument(params: {
  emailVerified: boolean;
  exists: boolean;
  data?: { active?: unknown; role?: unknown } | null;
}): { isAdmin: boolean; status: AdminAuthStatus } {
  if (params.emailVerified !== true) {
    return { isAdmin: false, status: 'email_unverified' };
  }
  if (!params.exists || !params.data) {
    return { isAdmin: false, status: 'missing_admin_doc' };
  }
  if (params.data.active !== true) {
    return { isAdmin: false, status: 'inactive_admin' };
  }
  const role = typeof params.data.role === 'string' ? params.data.role : '';
  if (!(ALLOWED_ADMIN_ROLES as readonly string[]).includes(role)) {
    return { isAdmin: false, status: 'invalid_role' };
  }
  return { isAdmin: true, status: 'authorized' };
}

export function classifyFirestoreAdminError(error: unknown): AdminAuthStatus {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message || '').toLowerCase()
        : '';

  if (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    message.includes('missing or insufficient permissions') ||
    message.includes('permission_denied')
  ) {
    return 'permission_denied';
  }

  return 'backend_error';
}

export function isKnownAdminAuthStatus(value: unknown): value is AdminAuthStatus {
  return (
    value === 'checking' ||
    value === 'unauthenticated' ||
    value === 'authorized' ||
    value === 'missing_admin_doc' ||
    value === 'inactive_admin' ||
    value === 'invalid_role' ||
    value === 'email_unverified' ||
    value === 'permission_denied' ||
    value === 'invalid_token' ||
    value === 'backend_error'
  );
}

export function getAdminAuthDiagnosticMessage(
  status: AdminAuthStatus,
  email?: string | null
): { title: string; description: string } {
  const displayEmail = email || 'this account';
  switch (status) {
    case 'authorized':
      return {
        title: 'Administrator Verified',
        description: `Signed in as ${displayEmail}.`,
      };
    case 'missing_admin_doc':
      return {
        title: 'Unauthorized Account',
        description: `Signed in as ${displayEmail}, but no administrator profile exists for this account. Please sign in with the authorized store administrator Google account.`,
      };
    case 'inactive_admin':
      return {
        title: 'Administrator Account Inactive',
        description: `Signed in as ${displayEmail}, but this administrator profile is currently marked inactive. Contact the store owner to reactivate access.`,
      };
    case 'invalid_role':
      return {
        title: 'Insufficient Staff Role',
        description: `Signed in as ${displayEmail}, but this account does not have a valid administrator role assigned.`,
      };
    case 'email_unverified':
      return {
        title: 'Email Verification Required',
        description: `The email address for ${displayEmail} is not verified. Verify your Google account email before accessing the Staff Portal.`,
      };
    case 'permission_denied':
      return {
        title: 'Access Verification Blocked',
        description: `Signed in as ${displayEmail}, but Firestore security rules blocked reading your administrator verification record. Access cannot be granted until the updated security rules are published.`,
      };
    case 'invalid_token':
      return {
        title: 'Session Token Rejected',
        description: `Signed in as ${displayEmail}, but your authentication token was rejected by the server. Please sign out and sign in again.`,
      };
    case 'backend_error':
      return {
        title: 'Authorization Service Unavailable',
        description: `Signed in as ${displayEmail}, but administrator verification could not be completed due to a server or network error. Please retry in a moment.`,
      };
    case 'checking':
      return {
        title: 'Verifying Staff Credentials...',
        description: 'Checking administrator authorization...',
      };
    case 'unauthenticated':
    default:
      return {
        title: 'Administrator Sign-In',
        description:
          'Sign in with your authorized Google administrator account to access Store Operations, Orders, and Wholesale Leads.',
      };
  }
}

export function isBackendUnmountedError(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (status === 501 || status === 404) {
    return true;
  }
  if (
    message.includes('unexpected response format') ||
    message.includes('php backend endpoint is not mounted') ||
    message.includes('failed to fetch') ||
    message.includes('networkerror')
  ) {
    return true;
  }
  return false;
}

export function resolveBackendSessionDiagnostic(session: {
  authenticated?: boolean;
  isAdmin?: boolean;
  authStatus?: unknown;
} | null | undefined): { isAdmin: boolean; diagnostic: AdminAuthDiagnostic } {
  if (session?.authenticated === true && session?.isAdmin === true) {
    return {
      isAdmin: true,
      diagnostic: { status: 'authorized', message: null, source: 'backend' },
    };
  }

  if (session?.authenticated !== true) {
    if (
      isKnownAdminAuthStatus(session?.authStatus) &&
      session.authStatus !== 'unauthenticated' &&
      session.authStatus !== 'authorized'
    ) {
      return {
        isAdmin: false,
        diagnostic: { status: session.authStatus, message: null, source: 'backend' },
      };
    }
    return {
      isAdmin: false,
      diagnostic: {
        status: 'invalid_token',
        message:
          session?.authenticated === false
            ? 'Your sign-in token was not accepted by the verification service. Please retry or sign in again.'
            : 'Your backend session response could not be verified as authenticated. Please sign out and sign in again.',
        source: 'backend',
      },
    };
  }

  return {
    isAdmin: false,
    diagnostic: {
      status:
        isKnownAdminAuthStatus(session?.authStatus) && session.authStatus !== 'authorized'
          ? session.authStatus
          : 'missing_admin_doc',
      message: null,
      source: 'backend',
    },
  };
}

export function resolveBackendErrorDiagnostic(error: unknown): {
  shouldFallbackToFirestore: boolean;
  diagnostic?: AdminAuthDiagnostic;
} {
  if (isBackendUnmountedError(error)) {
    return { shouldFallbackToFirestore: true };
  }

  const errData = (error as { data?: { authStatus?: unknown } } | null)?.data;
  const errStatus =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;

  if (isKnownAdminAuthStatus(errData?.authStatus)) {
    return {
      shouldFallbackToFirestore: false,
      diagnostic: { status: errData.authStatus, message: null, source: 'backend' },
    };
  }

  if (errStatus === 401 || (error instanceof Error && error.name === 'AuthTokenRetrievalError')) {
    return {
      shouldFallbackToFirestore: false,
      diagnostic: {
        status: 'invalid_token',
        message: error instanceof Error ? error.message : null,
        source: 'backend',
      },
    };
  }

  return {
    shouldFallbackToFirestore: false,
    diagnostic: { status: 'backend_error', message: null, source: 'backend' },
  };
}

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

export interface AdminVerificationStatePatch {
  currentUser?: AuthUserSummary | null;
  isAdminUser?: boolean;
  adminAuthDiagnostic?: AdminAuthDiagnostic;
  isAuthReady?: boolean;
}

export interface AdminVerificationCoordinatorDeps {
  fetchBackendSession: () => Promise<{
    authenticated?: boolean;
    isAdmin?: boolean;
    authStatus?: unknown;
  } | null | undefined>;
  fetchFirestoreAdminDoc: (uid: string) => Promise<{
    exists: boolean;
    data?: { active?: unknown; role?: unknown } | null;
  }>;
  onStateChange: (patch: AdminVerificationStatePatch) => void;
  onFirestoreError?: (status: AdminAuthStatus) => void;
}

export function createAdminVerificationCoordinator(deps: AdminVerificationCoordinatorDeps) {
  let verificationSeq = 0;
  let activeUid: string | null = null;
  let activeUser: AuthUserSummary | null = null;
  let pendingRedirectError: string | null = null;
  let disposed = false;

  const isCurrentRequest = (seq: number, expectedUid: string | null): boolean =>
    !disposed && verificationSeq === seq && activeUid === expectedUid;

  const mergeRedirectMessage = (
    diagnostic: AdminAuthDiagnostic,
    redirectError: string | null
  ): AdminAuthDiagnostic => {
    if (!redirectError) return diagnostic;
    return {
      ...diagnostic,
      message: diagnostic.message
        ? `${redirectError} (${diagnostic.message})`
        : redirectError,
    };
  };

  const setRedirectError = (message: string | null) => {
    pendingRedirectError = message || null;
  };

  const verifyUser = async (user: AuthUserSummary | null): Promise<void> => {
    if (disposed) return;

    const seq = ++verificationSeq;
    const expectedUid = user?.uid ?? null;
    activeUid = expectedUid;
    activeUser = user;

    const redirectError = pendingRedirectError;
    pendingRedirectError = null;

    if (!user) {
      deps.onStateChange({
        currentUser: null,
        isAdminUser: false,
        adminAuthDiagnostic: {
          status: 'unauthenticated',
          message: redirectError,
          source: 'none',
        },
        isAuthReady: true,
      });
      return;
    }

    // Clear stale authorization/diagnostic immediately when user changes or verification starts
    deps.onStateChange({
      currentUser: user,
      isAdminUser: false,
      adminAuthDiagnostic: {
        status: 'checking',
        message: redirectError,
        source: 'none',
      },
      isAuthReady: false,
    });

    try {
      const session = await deps.fetchBackendSession();
      if (!isCurrentRequest(seq, expectedUid)) return;

      const resolved = resolveBackendSessionDiagnostic(session);
      deps.onStateChange({
        isAdminUser: resolved.isAdmin,
        adminAuthDiagnostic: mergeRedirectMessage(resolved.diagnostic, redirectError),
        isAuthReady: true,
      });
    } catch (apiErr) {
      if (!isCurrentRequest(seq, expectedUid)) return;

      const fallbackCheck = resolveBackendErrorDiagnostic(apiErr);
      if (!fallbackCheck.shouldFallbackToFirestore) {
        deps.onStateChange({
          isAdminUser: false,
          adminAuthDiagnostic: mergeRedirectMessage(
            fallbackCheck.diagnostic || {
              status: 'backend_error',
              message: null,
              source: 'backend',
            },
            redirectError
          ),
          isAuthReady: true,
        });
        return;
      }

      try {
        const adminSnap = await deps.fetchFirestoreAdminDoc(user.uid);
        if (!isCurrentRequest(seq, expectedUid)) return;

        const evalResult = evaluateAdminDocument({
          emailVerified: user.emailVerified,
          exists: adminSnap.exists,
          data: adminSnap.exists ? adminSnap.data ?? null : null,
        });
        deps.onStateChange({
          isAdminUser: evalResult.isAdmin,
          adminAuthDiagnostic: mergeRedirectMessage(
            {
              status: evalResult.status,
              message: null,
              source: 'firestore',
            },
            redirectError
          ),
          isAuthReady: true,
        });
      } catch (firestoreErr) {
        if (!isCurrentRequest(seq, expectedUid)) return;

        const classifiedStatus = classifyFirestoreAdminError(firestoreErr);
        deps.onFirestoreError?.(classifiedStatus);
        deps.onStateChange({
          isAdminUser: false,
          adminAuthDiagnostic: mergeRedirectMessage(
            {
              status: classifiedStatus,
              message: null,
              source: 'firestore',
            },
            redirectError
          ),
          isAuthReady: true,
        });
      }
    }
  };

  const retry = async (): Promise<void> => {
    if (disposed) return;
    await verifyUser(activeUser);
  };

  const dispose = (): void => {
    disposed = true;
    verificationSeq += 1;
    activeUid = null;
    activeUser = null;
  };

  const resetForMount = (): void => {
    disposed = false;
  };

  return {
    setRedirectError,
    verifyUser,
    retry,
    dispose,
    resetForMount,
    getVerificationSeq: () => verificationSeq,
    getActiveUid: () => activeUid,
  };
}

