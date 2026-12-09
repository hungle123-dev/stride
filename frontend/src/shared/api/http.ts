import "server-only";

import createClient from "openapi-fetch";
import type { paths } from "./schema";

const API_ORIGIN = process.env.API_INTERNAL_URL ?? "http://localhost:8080";
const TIMEOUT_MS = 3_000;

/**
 * Typed client for the STRIDE API. Paths, query parameters and response bodies come from `schema.d.ts`, which is
 * generated from docs/api/openapi.yaml (`npm run api:types`, ADR-0006): calling a path or reading a field the
 * contract does not have fails `npm run typecheck`. Server-side only; the browser never calls the API directly.
 */
export const api = createClient<paths>({
  baseUrl: `${API_ORIGIN}/api/v1`,
  headers: { Accept: "application/json" },
  // Every call gives up after 3 s so a slow API cannot hang page rendering.
  fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
});

/** What an `api.GET(...)` call resolves to when the success body uses the `{ "data": ... }` envelope. */
type EnvelopedResult<T> = { data?: { data: T }; response: Response };

/**
 * Waits for an API call and returns the payload inside the `{ "data": ... }` envelope (API-GUIDELINES §3).
 * Throws on a non-2xx status so the caller's error boundary or fallback takes over.
 */
export async function unwrap<T>(call: Promise<EnvelopedResult<T>>): Promise<T> {
  const { data, response } = await call;
  if (!response.ok || data === undefined) {
    throw new Error(`${response.url} failed with HTTP ${response.status}`);
  }
  return data.data;
}
