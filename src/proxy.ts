import { NextResponse, type NextRequest } from "next/server";

/**
 * Fast first gate for /admin pages: no session cookie → login page.
 * This is a convenience only. Real verification (signature, revocation,
 * admin_users role) happens server-side in the admin layout and in every
 * /api/admin handler.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  if (!request.cookies.get("__session")?.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
