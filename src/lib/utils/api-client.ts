"use client";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Calls our own /api routes and unwraps the { ok, data | error } envelope. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  let body: { ok?: boolean; data?: T; error?: { code: string; message: string; details?: unknown } } = {};
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth")) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the server re-reads the session cookie
    window.location.href = "/admin/login";
  }
  if (!res.ok || !body.ok) {
    throw new ApiError(res.status, body.error?.code ?? "HTTP_ERROR", body.error?.message ?? `Request failed (${res.status})`, body.error?.details);
  }
  return body.data as T;
}

export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !Array.isArray(err.details)) return {};
  const out: Record<string, string> = {};
  for (const d of err.details as { path?: string; message?: string }[]) if (d?.path && d.message) out[d.path] ??= d.message;
  return out;
}
