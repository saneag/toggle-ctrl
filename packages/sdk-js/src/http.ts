import type { FetchFunction, HttpResult } from "./types.js";

export const retryDelayMs = 500;

async function send(
  fetchFunction: FetchFunction,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<HttpResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFunction(url, { ...init, signal: controller.signal });
    const body = response.status === 304 ? undefined : await response.json().catch(() => undefined);
    return { status: response.status, body, etag: response.headers.get("ETag") };
  } finally {
    clearTimeout(timer);
  }
}

// Network errors and 5xx are retried once. 4xx answers are final. Throws if both tries fail.
export async function requestJson(
  fetchFunction: FetchFunction,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<HttpResult> {
  try {
    const first = await send(fetchFunction, url, init, timeoutMs);
    if (first.status < 500) return first;
  } catch {
    // Fall through to the retry.
  }
  await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  return send(fetchFunction, url, init, timeoutMs);
}
