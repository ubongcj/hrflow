import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

type Role = "SUPER_ADMIN" | "HR_ADMIN" | "DEPARTMENT_MANAGER" | "EMPLOYEE" | "CANDIDATE" | "PAYROLL_ACCOUNTANT";

const publicRoutes = ["/", "/login", "/register", "/forgot-password"];

const publicPrefixes = ["/careers", "/candidate-portal", "/api/auth"];

const roleRestrictions: { prefix: string; roles: Role[] }[] = [
  { prefix: "/dashboard/settings", roles: ["SUPER_ADMIN", "HR_ADMIN"] },
  { prefix: "/dashboard/payroll", roles: ["SUPER_ADMIN", "HR_ADMIN", "PAYROLL_ACCOUNTANT"] },
  { prefix: "/dashboard/recruitment", roles: ["SUPER_ADMIN", "HR_ADMIN", "DEPARTMENT_MANAGER"] },
  { prefix: "/dashboard/employees", roles: ["SUPER_ADMIN", "HR_ADMIN", "DEPARTMENT_MANAGER"] },
];

function isPublicRoute(pathname: string): boolean {
  if (publicRoutes.includes(pathname)) return true;
  return publicPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/")
  );
}

function getRoleRestriction(pathname: string): Role[] | null {
  for (const r of roleRestrictions) {
    if (pathname === r.prefix || pathname.startsWith(r.prefix + "/")) return r.roles;
  }
  return null;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isPublicRoute(pathname)) return NextResponse.next();

  const token = await getToken({ req, secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET });

  if (pathname.startsWith("/api/")) {
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!token) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const allowedRoles = getRoleRestriction(pathname);
    if (allowedRoles) {
      const userRole = token.role as Role;
      if (!allowedRoles.includes(userRole)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
    }

    return NextResponse.next();
  }

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
