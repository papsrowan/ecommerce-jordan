import { AppError } from "@/lib/errors/app-error";

export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser / server-to-server calls without Origin only if no cookie auth is relied upon,
    // or verify Referer when Origin is absent in browser contexts.
    const referer = request.headers.get("referer");
    if (!referer) return;
    validateUrlMatchesHost(referer, request);
    return;
  }

  validateUrlMatchesHost(origin, request);
}

function validateUrlMatchesHost(urlValue: string, request: Request): void {
  let parsed: URL;
  try {
    parsed = new URL(urlValue);
  } catch {
    throw AppError.forbidden("Origine de requête invalide.");
  }

  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  const allowedHosts = new Set<string>();
  if (hostHeader) allowedHosts.add(hostHeader.toLowerCase());
  if (appUrl) {
    try {
      allowedHosts.add(new URL(appUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env fallback
    }
  }

  if (allowedHosts.size > 0 && !allowedHosts.has(parsed.host.toLowerCase())) {
    throw AppError.forbidden("Requête cross-origin refusée.");
  }
}
