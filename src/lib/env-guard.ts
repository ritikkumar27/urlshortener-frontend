export function isLocalBuildHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '[::1]' ||
    normalized.endsWith('.local')
  );
}

export function validateProductionApiUrl(apiUrl: string | undefined): string {
  const value = apiUrl?.trim();
  if (!value) {
    throw new Error(
      'PUBLIC_API_URL is required for production frontend builds and must use https://.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`PUBLIC_API_URL '${value}' is not a valid URL.`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(
      `PUBLIC_API_URL '${value}' must use https:// in production builds.`,
    );
  }

  if (isLocalBuildHostname(parsed.hostname)) {
    throw new Error(
      `PUBLIC_API_URL '${value}' cannot point to localhost or loopback in production builds.`,
    );
  }

  return parsed.toString().replace(/\/$/, '');
}
