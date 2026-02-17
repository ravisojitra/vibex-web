import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { dodopaymentsClient } from "@dodopayments/better-auth";

/**
 * Better Auth client
 *
 * Features:
 * - Email OTP authentication
 * - Dodo Payments checkout sessions
 * - Customer portal access
 * - Subscription management
 */
export const authClient = createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3001",
    fetchOptions: {
        credentials: "include",
    },
    plugins: [
        emailOTPClient(),
        dodopaymentsClient(),
    ],
});

// Export commonly used auth methods for convenience
export const {
    signIn,
    signOut,
    useSession,
    getSession
} = authClient;
