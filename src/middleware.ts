import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/signup", "/auth"];

export async function middleware(request: NextRequest) {
  // Collected here instead of written straight to a response, since the
  // final response object (redirect vs next, with vs without the identity
  // headers below) isn't decided until after getUser() resolves.
  const pendingCookies: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          pendingCookies.push(...cookiesToSet);
        },
      },
    },
  );

  const { data } = await supabase.auth.getUser();
  const isPublicPath = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!data.user && !isPublicPath) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    const redirectResponse = NextResponse.redirect(loginUrl);
    pendingCookies.forEach(({ name, value, options }) => redirectResponse.cookies.set(name, value, options));
    return redirectResponse;
  }

  if (data.user && isPublicPath) {
    const redirectResponse = NextResponse.redirect(new URL("/dashboard", request.url));
    pendingCookies.forEach(({ name, value, options }) => redirectResponse.cookies.set(name, value, options));
    return redirectResponse;
  }

  // Middleware already paid the one network round-trip to Supabase Auth a
  // request needs. Pass the validated identity through as request headers
  // so layouts/pages/route handlers can read it (see
  // src/lib/auth/current-user.ts) instead of calling
  // supabase.auth.getUser() — another network round-trip — all over again.
  const headers = new Headers(request.headers);
  if (data.user) {
    headers.set("x-user-id", data.user.id);
    headers.set("x-user-email", data.user.email ?? "");
  }

  const response = NextResponse.next({ request: { headers } });
  pendingCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
