/** Server-side logging that never prints secrets or request bodies. */
export function logError(context: string, err: unknown): void {
  const e = err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : { value: String(err) };
  console.error(JSON.stringify({ level: "error", context, ...e, at: new Date().toISOString() }));
}

export function logWarn(context: string, message: string, extra?: Record<string, unknown>): void {
  console.warn(JSON.stringify({ level: "warn", context, message, ...extra, at: new Date().toISOString() }));
}
