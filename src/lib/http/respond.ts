import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, errors } from "./errors";
import { logError } from "./log";

/** Consistent JSON envelope: { ok: true, data } | { ok: false, error: { code, message, details? } } */
export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true, data }, { ...init, headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) } });
}

export function fail(err: unknown, context: string): NextResponse {
  unstable_rethrow(err); // let Next.js control-flow signals (prerender bail-out, redirect) through
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return fail(errors.badRequest(details[0]?.message ?? "Invalid request.", details), context);
  }
  if (err instanceof AppError) {
    const headers: Record<string, string> = { "Cache-Control": "no-store" };
    if (err.status === 429 && err.details && typeof err.details === "object" && "retryAfter" in err.details) {
      headers["Retry-After"] = String((err.details as { retryAfter: number }).retryAfter);
    }
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } },
      { status: err.status, headers },
    );
  }
  logError(context, err);
  return NextResponse.json(
    { ok: false, error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** Read a JSON body with a hard size cap (default 64 KB). */
export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw errors.tooLarge();
  const textBody = await request.text();
  if (new TextEncoder().encode(textBody).length > maxBytes) throw errors.tooLarge();
  if (!textBody) return {};
  try {
    return JSON.parse(textBody);
  } catch {
    throw errors.badRequest("Body must be valid JSON.");
  }
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}
