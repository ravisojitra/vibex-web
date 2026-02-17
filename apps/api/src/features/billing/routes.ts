import { Hono } from "hono";
import { requireAuth, errorHandler, validateBody } from "@/middleware";
import {
    getBillingStatus,
    getPlans,
    getTransactions,
    cancelSubscription,
    reactivateSubscription,
    changePlan,
    cancelDowngrade,
    calculateTopupPrice,
    getBillingDetails,
    saveBillingDetails,
} from "./billing.controller";
import {
    cancelSubscriptionSchema,
    reactivateSubscriptionSchema,
    changePlanSchema,
    billingAddressSchema,
} from "./billing.schemas";

const billingRouter = new Hono();

// Error handler
billingRouter.onError((error, ctx) => errorHandler(error, ctx));

// Plans (public endpoint)
billingRouter.get("/plans", getPlans);

// Apply auth middleware to all remaining routes
billingRouter.use("*", requireAuth);

// Status and balance routes
billingRouter.get("/status", getBillingStatus);

// Subscription management
billingRouter.post("/subscription/cancel", validateBody(cancelSubscriptionSchema), cancelSubscription);
billingRouter.post("/subscription/reactivate", validateBody(reactivateSubscriptionSchema), reactivateSubscription);
billingRouter.post("/subscription/change-plan", validateBody(changePlanSchema), changePlan);
billingRouter.post("/subscription/cancel-downgrade", validateBody(reactivateSubscriptionSchema), cancelDowngrade);

// Transaction history
billingRouter.get("/transactions", getTransactions);

// Utility
billingRouter.get("/topup-price", calculateTopupPrice);

// Billing details (address management)
billingRouter.get("/billing-details", getBillingDetails);
billingRouter.post("/billing-details", validateBody(billingAddressSchema), saveBillingDetails);

export { billingRouter };
