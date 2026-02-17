import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { dodopayments, checkout, portal, webhooks } from "@dodopayments/better-auth";
import DodoPayments from "dodopayments";
import { db } from "@/lib/db";
import { plans, userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { sendOtpEmail } from "./email";
import { processWebhook } from "@/features/billing/services/webhook.service";
import { BILLING_CONFIG } from "@/features/billing/services/billing.service";

/**
 * Dodo Payments client instance
 * Used by the Better Auth adapter for payment operations
 */
export const dodoClient = new DodoPayments({
    bearerToken: process.env.DODO_PAYMENTS_API_KEY!,
    environment: (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode") || "test_mode",
});

/**
 * Better Auth configuration
 *
 * Features:
 * - Email OTP authentication
 * - Google OAuth
 * - Automatic Dodo customer creation on signup
 * - Checkout session management via adapter
 * - Customer portal access
 * - Webhook handling with signature verification
 */
export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3001",
    database: drizzleAdapter(db, {
        provider: "pg",
    }),
    emailAndPassword: {
        enabled: false,
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
            redirectURI: process.env.BETTER_AUTH_URL + "/api/auth/callback/google",
        },
    },
    plugins: [
        // Email OTP plugin for passwordless authentication
        emailOTP({
            async sendVerificationOTP({ email, otp, type }) {
                const subject = type === "sign-in"
                    ? "Your login code"
                    : type === "email-verification"
                        ? "Verify your email"
                        : "Reset your password";

                try {
                    await sendOtpEmail(subject, email, otp);
                } catch (error) {
                    console.error("Failed to send OTP email:", error);
                    throw new Error("Failed to send verification email");
                }
            },
            otpLength: 6,
            expiresIn: 300,
        }),

        // Dodo Payments plugin for billing integration
        // Note: Customer creation is handled in databaseHooks.user.create.after
        dodopayments({
            client: dodoClient,
            createCustomerOnSignUp: false,
            use: [
                // Checkout configuration with dynamic product mapping
                checkout({
                    products: async () => {
                        // Fetch active plans from database
                        const activePlans = await db
                            .select()
                            .from(plans)
                            .where(eq(plans.isActive, true));

                        const products = activePlans.map(plan => ({
                            productId: plan.dodoProductId,
                            slug: plan.id, // Use plan UUID as slug for easy mapping
                        }));

                        // Add top-up product if configured
                        if (process.env.DODO_TOPUP_PRODUCT_ID) {
                            products.push({
                                productId: process.env.DODO_TOPUP_PRODUCT_ID,
                                slug: "token-topup",
                            });
                        }

                        return products;
                    },
                    // Use absolute frontend URL for redirect after payment
                    successUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/pricing?success=true`,
                    authenticatedUsersOnly: true,
                }),

                // Customer portal for self-service billing management
                portal(),

                // Webhook handler with signature verification
                webhooks({
                    webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY!,
                    onPayload: async (payload) => {
                        // Delegate to our custom webhook handler for token credits
                        // Cast to any to handle SDK type mismatches
                        await processWebhook(payload as any);
                    },
                }),
            ],
        }),
    ],
    session: {
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60,
        },
        rolling: true,
        lifetime: "7d"
    },
    cookies: {
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
    },
    advanced: {
        cookiePrefix: "vibex",
    },
    trustedOrigins: [
        "http://localhost:3000",
    ],

    // Database hooks for user lifecycle events
    databaseHooks: {
        user: {
            create: {
                after: async (user) => {
                    console.log(`[Auth] User created: ${user.id} (${user.email})`);

                    try {
                        // 1. Create Dodo customer for the new user
                        const customer = await dodoClient.customers.create({
                            email: user.email,
                            name: user.name,
                        });

                        console.log(`[Auth] Dodo customer created: ${customer.customer_id} for user ${user.id}`);

                        // 2. Create userConfig with Dodo customer ID and free tokens
                        await db
                            .insert(userConfig)
                            .values({
                                id: `config_${user.id}`,
                                userId: user.id,
                                dodoCustomerId: customer.customer_id,
                                tokenBalance: BILLING_CONFIG.FREE_TRIAL_TOKENS,
                                freeTokensGranted: true,
                            })
                            .onConflictDoNothing();

                        console.log(`[Auth] Granted ${BILLING_CONFIG.FREE_TRIAL_TOKENS} free tokens to user ${user.id}`);
                    } catch (error) {
                        console.error(`[Auth] Failed to setup user ${user.id}:`, error);
                        // Don't throw - user creation should still succeed
                        // The customer/tokens can be created later if needed
                    }
                },
            },
        },
    },
});

// Export auth type for use in route handlers
export type Auth = typeof auth;
