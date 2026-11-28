import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { decryptToken } from "./features/auth/jwt";
import { logout } from "./features/auth/auth";

// 1. Specify protected and public routes
const protectedRoutes = ["/dashboard"];

export default async function proxy(req: NextRequest) {
  // 2. Check if the current route is protected or public
  const path = req.nextUrl.pathname;
  const isProtectedRoute = protectedRoutes.includes(path);

  // 3. Chech if session cookie exist and valid
  const sessionToken = (await cookies()).get("session")?.value;

  if (sessionToken) {
    const isValid = await decryptToken(sessionToken);
    if (!isValid) {
      await logout();
      (await cookies()).delete("session");
      return NextResponse.redirect(new URL("/login", req.nextUrl));
    }
  }

  // 4. Redirect to /login if the user is not authenticated
  if (isProtectedRoute && !sessionToken) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  return NextResponse.next();
}
// Routes Proxy should not run on
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\.png$).*)"],
};
