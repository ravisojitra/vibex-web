/**
 * Actions Routes
 * Custom actions CRUD and preferences management
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";
import { requireAuth, errorHandler, validateBody } from "@/middleware";
import { ActionsService } from "./actions.service";

const actionsRouter = new Hono();

// Error handler for actions router
actionsRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes
actionsRouter.use("*", requireAuth);

// ============================================================================
// Validation Schemas
// ============================================================================

export const createActionSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().min(1).max(500),
    icon: z.string().optional(),
    category: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    inputHint: z.string().min(1),
    inputExamples: z.array(z.string()).optional(),
    promptTemplate: z.string().min(1),
    systemInstructions: z.string().optional(),
});

export const updateActionSchema = createActionSchema.partial();

export const updatePreferencesSchema = z.object({
    recentActions: z.array(z.string()).optional(),
});

// ============================================================================
// Sync Routes
// ============================================================================

/**
 * GET /actions/sync
 * Sync all user's actions data (custom actions + preferences)
 */
async function syncActions(ctx: Context) {
    const user = ctx.get("user");
    const data = await ActionsService.syncUserData(user.id);
    return ctx.json(data);
}

actionsRouter.get("/sync", syncActions);

// ============================================================================
// Preferences Routes (must be before /:id to avoid conflict)
// ============================================================================

/**
 * GET /actions/preferences
 * Get user's action preferences
 */
async function getPreferences(ctx: Context) {
    const user = ctx.get("user");
    const preferences = await ActionsService.getPreferences(user.id);
    return ctx.json(preferences);
}

actionsRouter.get("/preferences", getPreferences);

/**
 * PUT /actions/preferences
 * Update user's action preferences
 */
async function updatePreferences(ctx: Context) {
    const user = ctx.get("user");
    const data = ctx.get("validatedData") as z.infer<typeof updatePreferencesSchema>;
    const preferences = await ActionsService.updatePreferences(user.id, data);
    return ctx.json(preferences);
}

actionsRouter.put("/preferences", validateBody(updatePreferencesSchema), updatePreferences);

// ============================================================================
// Custom Actions CRUD
// ============================================================================

/**
 * GET /actions
 * List user's custom actions
 */
async function listActions(ctx: Context) {
    const user = ctx.get("user");
    const actions = await ActionsService.getUserActions(user.id);
    return ctx.json({ actions });
}

actionsRouter.get("/", listActions);

/**
 * POST /actions
 * Create a new custom action
 */
async function createAction(ctx: Context) {
    const user = ctx.get("user");
    const data = ctx.get("validatedData") as z.infer<typeof createActionSchema>;

    const action = await ActionsService.createAction({
        userId: user.id,
        ...data,
    });

    return ctx.json({ action }, 201);
}

actionsRouter.post("/", validateBody(createActionSchema), createAction);

/**
 * GET /actions/:id
 * Get a single custom action
 */
async function getAction(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    const action = await ActionsService.getActionById(id, user.id);

    if (!action) {
        return ctx.json({ error: "Action not found" }, 404);
    }

    return ctx.json({ action });
}

actionsRouter.get("/:id", getAction);

/**
 * PATCH /actions/:id
 * Update an existing custom action
 */
async function updateAction(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;
    const data = ctx.get("validatedData") as z.infer<typeof updateActionSchema>;

    const action = await ActionsService.updateAction({
        id,
        userId: user.id,
        ...data,
    });

    if (!action) {
        return ctx.json({ error: "Action not found" }, 404);
    }

    return ctx.json({ action });
}

actionsRouter.patch("/:id", validateBody(updateActionSchema), updateAction);

/**
 * DELETE /actions/:id
 * Delete a custom action
 */
async function deleteAction(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    await ActionsService.deleteAction(id, user.id);
    return ctx.json({ success: true });
}

actionsRouter.delete("/:id", deleteAction);

/**
 * POST /actions/:id/recent
 * Mark an action as recently used
 */
async function markAsRecent(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    await ActionsService.addToRecent(user.id, id);
    return ctx.json({ success: true });
}

actionsRouter.post("/:id/recent", markAsRecent);

export { actionsRouter };
