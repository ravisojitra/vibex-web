import { z } from "zod";

// Subscription management schemas
export const cancelSubscriptionSchema = z.object({
    subscriptionId: z.string().uuid(),
    reason: z.string().optional(),
    immediate: z.boolean().optional().default(false),
});

export const reactivateSubscriptionSchema = z.object({
    subscriptionId: z.string().uuid(),
});

export const changePlanSchema = z.object({
    subscriptionId: z.string().uuid(),
    newPlanId: z.string().uuid(),
});

// Transaction query schemas
export const transactionQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    offset: z.coerce.number().int().min(0).optional().default(0),
    type: z.enum(["subscription", "topup", "plan_change"]).optional(),
});

// Billing address schema
export const billingAddressSchema = z.object({
    street: z.string().min(5, "Street address must be at least 5 characters"),
    city: z.string().min(1, "City is required"),
    state: z.string().min(1, "State/Province is required"),
    zipcode: z.string().regex(/^\d{4,10}$/, "Postal code must be 4-10 digits"),
    country: z.string().length(2, "Country must be ISO alpha-2 code"),
});

// Types
export type CancelSubscriptionInput = z.infer<typeof cancelSubscriptionSchema>;
export type ReactivateSubscriptionInput = z.infer<typeof reactivateSubscriptionSchema>;
export type ChangePlanInput = z.infer<typeof changePlanSchema>;
export type BillingAddressInput = z.infer<typeof billingAddressSchema>;
export type TransactionQueryInput = z.infer<typeof transactionQuerySchema>;
