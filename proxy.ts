import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// An optimistic check on the session cookie, only to skip a flash of the wrong
// page. The real check happens in every Convex function.
export function proxy(request: NextRequest) {
  const signedIn = getSessionCookie(request) !== null;
  const { pathname, search } = request.nextUrl;

  if (pathname === "/") {
    return signedIn
      ? NextResponse.redirect(new URL("/app", request.url))
      : NextResponse.next();
  }

  if (!signedIn) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", pathname + search);
    return NextResponse.redirect(signIn);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/app", "/profile", "/g/:path*"],
};
