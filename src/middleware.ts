import { clerkMiddleware } from "@clerk/nextjs/server";

// Lets pages and server actions ask Clerk who is signed in.
// Each page still checks for itself (requireUser / requireMembership).
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|\\.well-known|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
