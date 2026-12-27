function getApiUrl(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_API_URL) {
    return import.meta.env.PUBLIC_API_URL;
  }
  return 'http://localhost:3000/api/v1';
}

export interface AuthUser {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
  name?: string | null;
}

// Single-flight lock so simultaneous 401s only send ONE /auth/refresh request
let refreshPromise: Promise<boolean> | null = null;

export function redirectToLogin(): void {
  window.location.href = '/login';
}

export async function refreshAccessToken(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${getApiUrl()}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function authFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  let response = await fetch(`${getApiUrl()}${path}`, {
    ...options,
    credentials: 'include',
  });

  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) {
      redirectToLogin();
      throw new Error('Session expired');
    }

    response = await fetch(`${getApiUrl()}${path}`, {
      ...options,
      credentials: 'include',
    });

    if (response.status === 401) {
      redirectToLogin();
      throw new Error('Session expired');
    }
  }

  return response;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    let response = await fetch(`${getApiUrl()}/auth/me`, {
      method: 'GET',
      credentials: 'include',
    });

    if (response.status === 401) {
      const refreshed = await refreshAccessToken();
      if (!refreshed) return null;

      response = await fetch(`${getApiUrl()}/auth/me`, {
        method: 'GET',
        credentials: 'include',
      });
    }

    if (!response.ok) return null;
    return (await response.json()) as AuthUser;
  } catch {
    return null;
  }
}

export async function logoutUser(redirectTo = '/login'): Promise<void> {
  try {
    await fetch(`${getApiUrl()}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
  } catch {
    // Still redirect even if backend is unreachable
  }

  window.location.href = redirectTo;
}

export async function extractErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const raw = await response.text();
    if (!raw) return `${fallback} (HTTP ${response.status})`;

    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.message) && parsed.message.length > 0) {
        return String(parsed.message[0]);
      }
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message;
      }
      if (typeof parsed?.error === 'string' && parsed.error.trim()) {
        return parsed.error;
      }
    } catch {
      const trimmed = raw.trim();
      if (trimmed && !trimmed.startsWith('<') && trimmed.length < 200) {
        return trimmed;
      }
    }
  } catch {
    // Ignore body read error
  }

  return `${fallback} (HTTP ${response.status})`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
