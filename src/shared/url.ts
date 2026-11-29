/** URL helpers for start server and page validation. */

const INTERNAL_URL_PATTERN =
  /^(chrome|chrome-extension|edge|extension|about|moz-extension|view-source|devtools|brave|opera|vivaldi):/i;

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }

  let withProtocol = trimmed;
  if (!/^https?:\/\//i.test(withProtocol)) {
    withProtocol = `https://${withProtocol}`;
  }

  const url = new URL(withProtocol);
  // Drop trailing slash from pathname root; keep deeper paths if configured.
  let pathname = url.pathname.replace(/\/+$/, "");
  if (pathname === "/") {
    pathname = "";
  }

  return `${url.protocol}//${url.host}${pathname}`;
}

export function joinUrl(baseUrl: string, path: string): string {
  const base = normalizeBaseUrl(baseUrl);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function isInternalBrowserUrl(url: string): boolean {
  if (!url) {
    return true;
  }
  return INTERNAL_URL_PATTERN.test(url.trim());
}

export function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function canSendUrlToStart(url: string): boolean {
  return isHttpUrl(url) && !isInternalBrowserUrl(url);
}
