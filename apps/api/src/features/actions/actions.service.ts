/**
 * Actions Service
 *
 * Manages custom actions and user preferences.
 * Handles CRUD operations for custom actions and recent actions.
 */

import { db } from "@/lib/db";
import { eq, and, desc } from "drizzle-orm";
import {
    customActions,
    actionPreferences,
    type CustomAction,
    type ActionPreferences,
} from "@/lib/schema";
import type {
    CreateCustomActionInput,
    UpdateCustomActionInput,
    ActionsSyncResponse,
} from "./types";

export class ActionsService {
    /**
     * Get all custom actions for a user
     */
    static async getUserActions(userId: string): Promise<CustomAction[]> {
        return await db
            .select()
            .from(customActions)
            .where(eq(customActions.userId, userId))
            .orderBy(desc(customActions.updatedAt));
    }

    /**
     * Get a single custom action by ID
     */
    static async getActionById(
        actionId: string,
        userId: string
    ): Promise<CustomAction | null> {
        const results = await db
            .select()
            .from(customActions)
            .where(
                and(
                    eq(customActions.id, actionId),
                    eq(customActions.userId, userId)
                )
            )
            .limit(1);
        return results[0] || null;
    }

    /**
     * Create a new custom action
     */
    static async createAction(
        input: CreateCustomActionInput
    ): Promise<CustomAction> {
        const [action] = await db
            .insert(customActions)
            .values({
                userId: input.userId,
                name: input.name,
                description: input.description,
                icon: input.icon || "star",
                category: input.category || "custom",
                keywords: input.keywords || [],
                inputHint: input.inputHint,
                inputExamples: input.inputExamples,
                promptTemplate: input.promptTemplate,
                systemInstructions: input.systemInstructions,
            })
            .returning();

        if (!action) {
            throw new Error("Failed to create custom action");
        }

        return action;
    }

    /**
     * Update an existing custom action
     */
    static async updateAction(
        input: UpdateCustomActionInput
    ): Promise<CustomAction | null> {
        const { id, userId, ...updateData } = input;

        // Build update object, only including defined fields
        const updateObj: Record<string, unknown> = {
            updatedAt: new Date(),
        };

        if (updateData.name !== undefined) updateObj.name = updateData.name;
        if (updateData.description !== undefined)
            updateObj.description = updateData.description;
        if (updateData.icon !== undefined) updateObj.icon = updateData.icon;
        if (updateData.category !== undefined)
            updateObj.category = updateData.category;
        if (updateData.keywords !== undefined)
            updateObj.keywords = updateData.keywords;
        if (updateData.inputHint !== undefined)
            updateObj.inputHint = updateData.inputHint;
        if (updateData.inputExamples !== undefined)
            updateObj.inputExamples = updateData.inputExamples;
        if (updateData.promptTemplate !== undefined)
            updateObj.promptTemplate = updateData.promptTemplate;
        if (updateData.systemInstructions !== undefined)
            updateObj.systemInstructions = updateData.systemInstructions;

        const updated = await db
            .update(customActions)
            .set(updateObj)
            .where(
                and(eq(customActions.id, id), eq(customActions.userId, userId))
            )
            .returning();

        return updated[0] || null;
    }

    /**
     * Delete a custom action
     */
    static async deleteAction(actionId: string, userId: string): Promise<void> {
        await db
            .delete(customActions)
            .where(
                and(
                    eq(customActions.id, actionId),
                    eq(customActions.userId, userId)
                )
            );
    }

    /**
     * Get user's action preferences (recent actions)
     */
    static async getPreferences(
        userId: string
    ): Promise<{ recentActions: string[] }> {
        const results = await db
            .select()
            .from(actionPreferences)
            .where(eq(actionPreferences.userId, userId))
            .limit(1);

        const prefs = results[0];
        return {
            recentActions: prefs?.recentActions || [],
        };
    }

    /**
     * Update user's action preferences
     */
    static async updatePreferences(
        userId: string,
        data: { recentActions?: string[] }
    ): Promise<ActionPreferences> {
        // Check if preferences exist
        const existing = await db
            .select()
            .from(actionPreferences)
            .where(eq(actionPreferences.userId, userId))
            .limit(1);

        if (existing.length > 0) {
            // Update existing preferences
            const updateObj: Record<string, unknown> = {
                updatedAt: new Date(),
            };
            if (data.recentActions !== undefined)
                updateObj.recentActions = data.recentActions;

            const [updated] = await db
                .update(actionPreferences)
                .set(updateObj)
                .where(eq(actionPreferences.userId, userId))
                .returning();

            if (!updated) {
                throw new Error("Failed to update action preferences");
            }

            return updated;
        } else {
            // Create new preferences
            const [inserted] = await db
                .insert(actionPreferences)
                .values({
                    userId,
                    recentActions: data.recentActions || [],
                })
                .returning();

            if (!inserted) {
                throw new Error("Failed to create action preferences");
            }

            return inserted;
        }
    }

    /**
     * Add action to recent list (maintains last 20)
     */
    static async addToRecent(userId: string, actionId: string): Promise<void> {
        const prefs = await this.getPreferences(userId);
        const recent = prefs.recentActions.filter((id) => id !== actionId);
        recent.unshift(actionId);

        await this.updatePreferences(userId, {
            recentActions: recent.slice(0, 20), // Keep last 20
        });
    }

    /**
     * Sync all user data (for initial load / device sync)
     */
    static async syncUserData(userId: string): Promise<ActionsSyncResponse> {
        const [actions, preferences] = await Promise.all([
            this.getUserActions(userId),
            this.getPreferences(userId),
        ]);

        return {
            customActions: actions.map((action) => ({
                id: action.id,
                type: "custom" as const,
                name: action.name,
                description: action.description,
                icon: action.icon,
                category: action.category as any,
                keywords: action.keywords,
                inputHint: action.inputHint,
                inputExamples: action.inputExamples || undefined,
                promptTemplate: action.promptTemplate,
                systemInstructions: action.systemInstructions || undefined,
                isEditable: true,
                userId: action.userId,
                createdAt: action.createdAt,
                updatedAt: action.updatedAt,
            })),
            recentActions: preferences.recentActions,
        };
    }
}
