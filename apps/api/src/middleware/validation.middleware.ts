import type { Context, Next } from "hono";
import type { ZodSchema } from "zod";

/**
 * Validation middleware factory
 * Creates middleware to validate request body with Zod schema
 */
export function validateBody(schema: ZodSchema) {
    return async (ctx: Context, next: Next) => {
        const body = await ctx.req.json();
        const validatedData = schema.parse(body);

        // Attach validated data to context
        ctx.set("validatedData", validatedData);

        await next();
    };
}

/**
 * Validation middleware for query parameters
 */
export function validateQuery(schema: ZodSchema) {
    return async (ctx: Context, next: Next) => {
        const query = ctx.req.query();
        const validatedData = schema.parse(query);

        ctx.set("validatedQuery", validatedData);

        await next();
    };
}

/**
 * Validation middleware for params
 */
export function validateParams(schema: ZodSchema) {
    return async (ctx: Context, next: Next) => {
        const params = ctx.req.param();
        const validatedData = schema.parse(params);

        ctx.set("validatedParams", validatedData);

        await next();
    };
}

