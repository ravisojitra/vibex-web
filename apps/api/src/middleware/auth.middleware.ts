import type { Context, Next } from "hono";
import { auth } from "@/lib/auth";
import { APIError } from "@/lib/errors";

/**
 * Auth middleware to protect routes
 * Attaches user session to context
 */
export async function requireAuth(ctx: Context, next: Next) {
    console.log("api call->", ctx.req.url);
    const session = await auth.api.getSession({
        headers: ctx.req.header(),
    });

    if (!session?.user) {
        throw new APIError("unauthorized:api", "Authentication required");
    }

    // Attach user to context for downstream handlers
    ctx.set("user", session.user);
    ctx.set("session", session);

    await next();
}

/**
 * Optional auth middleware
 * Attaches user session if available, but doesn't require it
 */
export async function optionalAuth(ctx: Context, next: Next) {
    const session = await auth.api.getSession({
        headers: ctx.req.header(),
    });

    if (session?.user) {
        ctx.set("user", session.user);
        ctx.set("session", session);
    }

    await next();
}

