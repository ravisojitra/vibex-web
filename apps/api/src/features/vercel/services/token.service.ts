import { db } from "@/lib/db";
import { userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { VERCEL_CONFIG } from "../config/vercel.config";

export interface VercelUser {
    username: string;
    id: string;
    email?: string;
}

export interface TokenValidationResult {
    valid: boolean;
    user?: VercelUser;
    error?: string;
}

export class VercelTokenService {
    /**
     * Validate a Vercel Personal Access Token
     * Makes a test API call to verify token is valid
     */
    static async validateToken(token: string): Promise<TokenValidationResult> {
        try {
            const response = await fetch(`${VERCEL_CONFIG.apiBaseUrl}${VERCEL_CONFIG.userEndpoint}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    return { valid: false, error: "Invalid or expired token" };
                }
                return { valid: false, error: `Failed to validate token: ${response.statusText}` };
            }

            const data = await response.json() as {
                user: {
                    id: string,
                    email: string,
                    name: string,
                    username: string,
                    avatar: string,
                    defaultTeamId: string,
                    version: string,
                    limited: boolean
                }
            };

            return {
                valid: true,
                user: {
                    username: data.user.username,
                    id: data.user.id,
                    email: data.user.email,
                },
            };
        } catch (error) {
            console.error("[VercelTokenService] Token validation error:", error);
            return { valid: false, error: "Failed to connect to Vercel API" };
        }
    }

    /**
     * Store Vercel token for a user
     */
    static async storeToken(userId: string, token: string): Promise<void> {
        const [existingConfig] = await db
            .select({ id: userConfig.id })
            .from(userConfig)
            .where(eq(userConfig.userId, userId))
            .limit(1);

        if (existingConfig) {
            await db
                .update(userConfig)
                .set({
                    vercelAccessToken: token,
                    vercelTokenAddedAt: new Date(),
                })
                .where(eq(userConfig.userId, userId));
        } else {
            // If no userConfig exists, we need to create one
            // This should rarely happen as userConfig is usually created on signup
            console.warn(`[VercelTokenService] No userConfig found for user ${userId}, cannot store token`);
            throw new Error("User configuration not found");
        }
    }

    /**
     * Get Vercel token for a user
     */
    static async getToken(userId: string): Promise<string | null> {
        const [config] = await db
            .select({ vercelAccessToken: userConfig.vercelAccessToken })
            .from(userConfig)
            .where(eq(userConfig.userId, userId))
            .limit(1);

        return config?.vercelAccessToken || null;
    }

    /**
     * Remove Vercel token for a user
     */
    static async removeToken(userId: string): Promise<void> {
        await db
            .update(userConfig)
            .set({
                vercelAccessToken: null,
                vercelTokenAddedAt: null,
            })
            .where(eq(userConfig.userId, userId));
    }

    /**
     * Get valid token or throw error
     * Validates the token is still valid with Vercel API
     */
    static async getValidToken(userId: string): Promise<string> {
        const token = await this.getToken(userId);

        if (!token) {
            throw new Error("VERCEL_TOKEN_REQUIRED");
        }

        const validation = await this.validateToken(token);

        if (!validation.valid) {
            // Clear invalid token
            await this.removeToken(userId);
            throw new Error("VERCEL_TOKEN_INVALID");
        }

        return token;
    }
}
