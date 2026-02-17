/**
 * Chat/Agent Routes
 * Chat streaming and message management
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { requireAuth, errorHandler, validateBody } from "@/middleware";
import { createChatSchema } from "./chat.schemas";
import { APIError } from "@/lib/errors";
import {
    deleteTrailingMessagesAction,
    getStreamIdsByProjectId,
    deleteStreamId,
    getChatByIdAction,
} from "./chat.actions";
import { createChatStream } from "./chat.service";
import { createProject, getProjectWithMessagesAction } from "@/features/project";
import { ProjectDatabaseBindingService } from "@/features/supabase/services/binding.service";
import { getStreamManager } from "@/lib/resumable-redis-stream";
import type { Project } from "@/lib/schema";
import { ConnectionService } from "@/features/connections/services/connection.service";
import { IntegrationService } from "@/features/connections/services/integration.service";
import type { ProjectConnections } from "./chat.types";

const chatRouter = new Hono();

// Error handler for chat router
chatRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes
chatRouter.use("*", requireAuth);

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /agent
 * Create a new chat message and stream response
 */
async function startAgent(ctx: Context) {
    const user = ctx.get("user");
    const data = ctx.get("validatedData");
    const { projectId, message, selectedChatModel, selectedVisibilityType, messages } = data;

    console.time("-----fetching project with messages-----")
    // Fetch project with messages in a single optimized query (with access control)
    const result = await getProjectWithMessagesAction(projectId, user);
    const projectBindings = await ProjectDatabaseBindingService.getProjectBindings(projectId);
    let projectData = result.project;
    let existingMessages = result.messages;
    if (!projectData) {
        // Project doesn't exist, create it
        projectData = await createProject({
            id: projectId,
            userId: user.id,
            name: "Untitled",
            visibility: selectedVisibilityType
        });
        existingMessages = [];
    } else {
        // Check write access: only owner/admin can send messages
        if (projectData.userId !== user.id && user.role !== "admin") {
            throw new APIError("forbidden:chat", "Only the project owner can send messages");
        }
    }
    console.timeEnd("-----fetching project with messages-----")

    // Fetch project connections (API keys and OAuth integrations)
    console.time("-----fetching project connections-----")
    let projectConnections: ProjectConnections | null = null;
    try {
        const [apiKeyConnections, oauthIntegrations] = await Promise.all([
            ConnectionService.getDecryptedProjectConnections(user.id, projectId),
            IntegrationService.getDecryptedProjectIntegrations(user.id, projectId),
        ]);
        projectConnections = { apiKeyConnections, oauthIntegrations };
    } catch (error) {
        console.error("Failed to fetch project connections:", error);
        // Continue without connections - non-critical
    }
    console.timeEnd("-----fetching project connections-----")

    // Get abort signal from request
    const abortSignal = ctx.req.raw.signal;


    console.log(
        JSON.stringify({ projectConnections, projectBindings }, null, 2)
    )
    // Create and return chat stream
    return await createChatStream({
        projectId,
        message,
        selectedChatModel,
        userId: user.id,
        projectData: projectData!,
        existingMessages,
        projectBindings,
        projectConnections,
        abortSignal,
        messages
    });
}

/**
 * DELETE /agent/message/:messageId/trailing
 * Delete message and all messages after it
 */
async function deleteTrailingMessages(ctx: Context) {
    const messageId = ctx.req.param("messageId") as string;
    const user = ctx.get("user");

    await deleteTrailingMessagesAction(messageId, user.id);

    return ctx.json({ success: true });
}

/**
 * GET /agent/:projectId/stream
 * Resume/stream agent output (SSE)
 */
async function getStream(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    const streamManager = getStreamManager();

    if (!streamManager) {
        console.log("Stream manager not available (Redis not configured)");
        return new Response(null, { status: 204 });
    }

    if (!projectId) {
        console.log("No projectId provided");
        return new Response(null, { status: 204 });
    }

    let chat: Project | null;
    try {
        chat = await getChatByIdAction(projectId);
    } catch (error) {
        console.error("Failed to get chat:", error);
        return new Response(null, { status: 204 });
    }

    if (!chat) {
        console.log("Chat not found");
        return new Response(null, { status: 204 });
    }

    if (chat.visibility === "private" && chat.userId !== user.id) {
        console.log("Not authorized");
        return new Response(null, { status: 204 });
    }

    // Get active stream IDs for this project
    const streamIds = await getStreamIdsByProjectId({ projectId });
    console.log("Found stream IDs:", streamIds);

    if (!streamIds.length) {
        console.log("No active streams found");
        return new Response(null, { status: 204 });
    }

    const recentStreamId = streamIds.at(-1);

    if (!recentStreamId) {
        console.log("No recent stream ID");
        return new Response(null, { status: 204 });
    }

    try {
        console.log("Attempting to resume stream:", recentStreamId);

        // Check if stream is still active
        const isActive = await streamManager.isStreamActive(recentStreamId);
        console.log("Stream active:", isActive);

        // Resume stream from Redis (works even if original producer died)
        const resumedStream = await streamManager.resumeStream(recentStreamId);

        if (!resumedStream) {
            console.log("Could not resume stream - no data found");
            // Clean up stale stream ID
            await deleteStreamId(recentStreamId, projectId);
            return new Response(null, { status: 204 });
        }

        console.log("Successfully created resume stream");

        return new Response(resumedStream, {
            status: 200,
            headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'X-Vercel-AI-UI-Message-Stream': 'v1',
            },
        });
    } catch (error) {
        console.error("Failed to resume stream:", error);
        await deleteStreamId(recentStreamId, projectId).catch(() => { });
        return new Response(null, { status: 204 });
    }
}

// ============================================================================
// Route Registration
// ============================================================================

// Agent routes
chatRouter.post("/", validateBody(createChatSchema), startAgent);
chatRouter.delete("/message/:messageId/trailing", deleteTrailingMessages);

// Stream routes
chatRouter.get("/:projectId/stream", getStream);

export { chatRouter };
