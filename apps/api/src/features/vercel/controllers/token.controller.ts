import type { Context } from "hono";
import { APIError } from "@/lib/errors";
import { VercelTokenService } from "../services/token.service";

/**
 * POST /api/vercel/token
 * Save or update Vercel Personal Access Token
 */
export async function saveVercelToken(ctx: Context) {
    const user = ctx.get("user");
    const { token } = ctx.get("validatedData");

    try {
        // Validate token with Vercel API
        const validation = await VercelTokenService.validateToken(token);

        if (!validation.valid) {
            throw new APIError("bad_request:vercel", validation.error || "Invalid Vercel token");
        }

        // Store token
        await VercelTokenService.storeToken(user.id, token);

        return ctx.json({
            success: true,
            data: {
                connected: true,
                username: validation.user?.username,
            },
        });
    } catch (error) {
        if (error instanceof APIError) {
            throw error;
        }
        console.error("[VercelTokenController] Failed to save token:", error);
        throw new APIError("bad_request:vercel", "Failed to save Vercel token");
    }
}

/**
 * GET /api/vercel/status
 * Check if user has valid Vercel token
 */
export async function getVercelStatus(ctx: Context) {
    const user = ctx.get("user");

    try {
        const token = await VercelTokenService.getToken(user.id);

        if (!token) {
            return ctx.json({
                success: true,
                data: { connected: false },
            });
        }

        // Validate token is still valid
        const validation = await VercelTokenService.validateToken(token);

        if (!validation.valid) {
            // Clear invalid token
            await VercelTokenService.removeToken(user.id);
            return ctx.json({
                success: true,
                data: {
                    connected: false,
                    reason: "token_expired",
                },
            });
        }

        return ctx.json({
            success: true,
            data: {
                connected: true,
                username: validation.user?.username,
            },
        });
    } catch (error) {
        console.error("[VercelTokenController] Failed to check status:", error);
        throw new APIError("bad_request:vercel", "Failed to check Vercel status");
    }
}

/**
 * DELETE /api/vercel/token
 * Remove Vercel token
 */
export async function removeVercelToken(ctx: Context) {
    const user = ctx.get("user");

    await VercelTokenService.removeToken(user.id);

    return ctx.json({
        success: true,
        data: { disconnected: true },
    });
}
