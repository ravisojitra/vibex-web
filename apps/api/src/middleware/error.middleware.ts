import type { Context } from "hono";
import { APIError } from "@/lib/errors";
import { ZodError } from "zod";

/**
 * Common error handler logic
 * Converts errors to proper API responses
 */
export function errorHandler(error: Error | unknown, ctx: Context) {
    console.error("API Error:", error);

    // Handle APIError
    if (error instanceof APIError) {
        const code = `${error.type}:${error.surface}`;
        return ctx.json(
            { code, message: error.message, cause: error.cause },
            error.statusCode as any
        );
    }

    // Handle Zod validation errors
    if (error instanceof ZodError) {
        const apiError = new APIError(
            "bad_request:api",
            `Validation failed: ${error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`
        );
        const code = `${apiError.type}:${apiError.surface}`;
        return ctx.json(
            { code, message: apiError.message, cause: apiError.cause },
            apiError.statusCode as any
        );
    }

    // Handle generic errors
    if (error instanceof Error) {
        const apiError = new APIError("bad_request:api", error.message);
        const code = `${apiError.type}:${apiError.surface}`;
        return ctx.json(
            { code, message: apiError.message, cause: apiError.cause },
            apiError.statusCode as any
        );
    }

    // Fallback for unknown errors
    const apiError = new APIError("bad_request:api", "An unexpected error occurred");
    const code = `${apiError.type}:${apiError.surface}`;
    return ctx.json(
        { code, message: apiError.message, cause: apiError.cause },
        apiError.statusCode as any
    );
}

