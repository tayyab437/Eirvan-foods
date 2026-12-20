import { getFirebaseAuth } from '../firebase/config';

export interface AuthUserLike {
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

export interface AuthProviderLike {
  currentUser: AuthUserLike | null;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  requireAuth?: boolean;
  optionalAuth?: boolean;
  authProvider?: () => Promise<AuthProviderLike | null>;
  fetchImpl?: typeof fetch;
}

export class AuthTokenRetrievalError extends Error {
  status = 401;
  data = { authStatus: 'invalid_token' as const };

  constructor(message = 'Authentication token could not be refreshed. Please sign in again.') {
    super(message);
    this.name = 'AuthTokenRetrievalError';
  }
}

interface ResolvedTokenResult {
  token: string | null;
  hadUser: boolean;
}

function createUnauthenticatedError(): Error & { status: number; data: { authStatus: string } } {
  const err = new Error('Authentication required. Please sign in to continue.') as Error & {
    status: number;
    data: { authStatus: string };
  };
  err.status = 401;
  err.data = { authStatus: 'unauthenticated' };
  return err;
}

async function resolveIdToken(
  required: boolean,
  forceRefresh = false,
  authProvider: () => Promise<AuthProviderLike | null> = getFirebaseAuth
): Promise<ResolvedTokenResult> {
  let auth: AuthProviderLike | null;
  try {
    auth = await authProvider();
  } catch (err) {
    if (required) {
      throw err instanceof Error ? err : new Error('Authentication service unavailable.');
    }
    return { token: null, hadUser: false };
  }

  const user = auth?.currentUser;
  if (!user) {
    if (required) {
      throw createUnauthenticatedError();
    }
    return { token: null, hadUser: false };
  }

  try {
    const token = await user.getIdToken(forceRefresh);
    if (typeof token === 'string' && token.length > 0) {
      return { token, hadUser: true };
    }
  } catch {
    // Fall through to single forced refresh attempt if initial call did not already force refresh
  }

  if (!forceRefresh) {
    try {
      const refreshed = await user.getIdToken(true);
      if (typeof refreshed === 'string' && refreshed.length > 0) {
        return { token: refreshed, hadUser: true };
      }
    } catch {
      // Throw structured token failure below
    }
  }

  throw new AuthTokenRetrievalError();
}

async function buildApiError(res: Response, fallbackVerb: string): Promise<Error & { status?: number; data?: unknown }> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error(
      `API returned unexpected response format (HTTP ${res.status}). Ensure PHP backend is reachable.`
    ) as Error & { status?: number; data?: unknown };
    err.status = res.status;
    return err;
  }

  const data = await res.json();
  const err = new Error(data?.error || data?.message || `${fallbackVerb} (HTTP ${res.status}).`) as Error & {
    status?: number;
    data?: unknown;
  };
  err.status = res.status;
  err.data = data;
  return err;
}

export async function apiRequest<T = any>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    requireAuth = false,
    optionalAuth = false,
    authProvider = getFirebaseAuth,
    fetchImpl = fetch,
  } = options;

  const baseHeaders: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    baseHeaders['Content-Type'] = 'application/json';
  }

  let authResult: ResolvedTokenResult = { token: null, hadUser: false };
  if (requireAuth || optionalAuth) {
    authResult = await resolveIdToken(requireAuth, false, authProvider);
  }

  const performFetch = (token: string | null) => {
    const headers = { ...baseHeaders };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetchImpl(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  };

  let res = await performFetch(authResult.token);

  if (res.status === 401 && (requireAuth || optionalAuth) && authResult.hadUser) {
    const refreshed = await resolveIdToken(true, true, authProvider);
    if (refreshed.token && refreshed.token !== authResult.token) {
      res = await performFetch(refreshed.token);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error(
      `API returned unexpected response format (HTTP ${res.status}). Ensure PHP backend is reachable.`
    ) as Error & { status?: number; data?: unknown };
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.error || data?.message || `Request failed (HTTP ${res.status}).`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data as T;
}

export async function apiUploadFile<T = any>(
  path: string,
  formData: FormData,
  requireAuth = true,
  deps?: { authProvider?: () => Promise<AuthProviderLike | null>; fetchImpl?: typeof fetch }
): Promise<T> {
  const authProvider = deps?.authProvider ?? getFirebaseAuth;
  const fetchImpl = deps?.fetchImpl ?? fetch;

  let authResult: ResolvedTokenResult = { token: null, hadUser: false };
  if (requireAuth) {
    authResult = await resolveIdToken(true, false, authProvider);
  }

  const performUpload = (token: string | null) => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetchImpl(path, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'same-origin',
    });
  };

  let res = await performUpload(authResult.token);

  if (res.status === 401 && requireAuth && authResult.hadUser) {
    const refreshed = await resolveIdToken(true, true, authProvider);
    if (refreshed.token && refreshed.token !== authResult.token) {
      res = await performUpload(refreshed.token);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw await buildApiError(res, 'Upload failed');
  }

  const data = await res.json();
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.error || data?.message || `Upload failed (HTTP ${res.status}).`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data as T;
}
