import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { verifyAdminSession, type AdminContext } from "./guard";
import { SESSION_COOKIE } from "./session";

/** For Server Components: the signed-in admin or null. Must be rendered inside <Suspense>. */
export async function getCurrentAdmin(): Promise<AdminContext | null> {
  const store = await cookies();
  // cookies() can resolve during a runtime prerender (partialPrefetching), and verifying
  // the session reads the clock, so keep the check out of every prerender.
  await io();
  return verifyAdminSession(store.get(SESSION_COOKIE)?.value);
}
