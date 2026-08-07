import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Everything is landlord-private by default; the exceptions are the tenant side
 * of the product and the sign-in flow.
 *
 * API routes are intentionally *not* protected here. They authorize themselves
 * (see `src/lib/auth.ts`) so they can answer 401/403 as JSON instead of being
 * redirected to a sign-in page, and so that the one public write — a tenant
 * submitting an application — stays a POST on an otherwise private path.
 * `clerkMiddleware` still runs on them, which is what makes `auth()` available
 * inside the handlers.
 */
const isTenantRoute = createRouteMatcher(["/listings/(.*)/apply"]);
const isAuthRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);
const isApiRoute = createRouteMatcher(["/api/(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isTenantRoute(req) || isAuthRoute(req) || isApiRoute(req)) return;
  await auth.protect();
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
