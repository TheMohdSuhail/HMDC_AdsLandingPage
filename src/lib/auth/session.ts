export const SESSION_COOKIE = "__session";

export function sessionMaxAgeSeconds(): number {
  const days = Number.parseInt(process.env.SESSION_MAX_AGE_DAYS ?? "5", 10);
  const safe = Number.isFinite(days) && days >= 1 && days <= 14 ? days : 5; // Firebase allows max 14 days
  return safe * 24 * 60 * 60;
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}
