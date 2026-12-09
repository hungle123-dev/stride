import "server-only";

const API_ORIGIN = process.env.API_INTERNAL_URL ?? "http://localhost:8080";

/** Success envelope of the STRIDE API (API-GUIDELINES §3). */
type ApiResponse<T> = { data: T };

/** GET a resource from the API on the server. Throws on non-2xx so callers can show a fallback. */
export async function apiGet<T>(path: `/api/v1/${string}`): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    throw new Error(`GET ${path} failed with HTTP ${response.status}`);
  }
  const body = (await response.json()) as ApiResponse<T>;
  return body.data;
}
