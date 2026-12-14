/** Errors with a stable code and HTTP status that are safe to show admins. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errors = {
  unauthorized: () => new AppError(401, "UNAUTHORIZED", "Please sign in again."),
  forbidden: (msg = "You do not have permission to do this.") => new AppError(403, "FORBIDDEN", msg),
  notFound: (what: string) => new AppError(404, "NOT_FOUND", `${what} not found.`),
  conflict: (code: string, msg: string, details?: unknown) => new AppError(409, code, msg, details),
  badRequest: (msg: string, details?: unknown) => new AppError(400, "VALIDATION_ERROR", msg, details),
  tooLarge: () => new AppError(413, "PAYLOAD_TOO_LARGE", "Request is too large."),
  rateLimited: (retryAfter: number) => new AppError(429, "RATE_LIMITED", "Too many requests. Please wait a moment.", { retryAfter }),
};
