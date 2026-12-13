export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );
}

export function isLoopbackUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return /127\.0\.0\.1|localhost/i.test(url);
  }
}

export function isRemoteHostedOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  return !isLoopbackUrl(window.location.origin);
}

export function isMobileLoopbackTarget(liveApiUrl: string): boolean {
  return isMobileDevice() && isLoopbackUrl(liveApiUrl);
}
