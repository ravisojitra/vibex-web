import { asc, eq, gte, and, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { APIError } from "@/lib/errors";
import { message, projects, stream, type DBMessage, type Project } from "@/lib/schema";
import type { ChatMessage } from "./chat.types";

/**
 * Create a stream ID for chat streaming
 */
export async function createStreamId(streamId: string, projectId: string): Promise<void> {
    try {
        await db
            .insert(stream)
            .values({ id: streamId, projectId, createdAt: new Date() });
    } catch (error) {
        console.error("Failed to create stream id:", error);
        throw new APIError("bad_request:database", "Failed to create stream id");
    }
}

/**
 * Get chat/project by ID
 */
export async function getChatByIdAction(id: string): Promise<Project | null> {
    try {
        const [selectedChat] = await db.select().from(projects).where(eq(projects.id, id));
        return selectedChat || null;
    } catch (error) {
        console.error("Failed to get chat by id:", error);
        throw new APIError("bad_request:database", "Failed to get chat by id");
    }
}

/**
 * Get all messages for a project/chat
 */
export async function getMessagesByProjectIdAction(id: string): Promise<DBMessage[]> {
    try {
        return await db
            .select()
            .from(message)
            .where(eq(message.projectId, id))
            .orderBy(asc(message.createdAt));
    } catch (error) {
        console.error("Failed to get messages by project id:", error);
        throw new APIError("bad_request:database", "Failed to get messages by project id");
    }
}

/**
 * Save chat messages
 * Uses onConflictDoUpdate to handle both:
 * 1. First-time save of user messages (will insert)
 * 2. Update of incomplete assistant messages on resume (will update)
 */
export async function saveMessages({ messages }: { messages: DBMessage[] }): Promise<void> {
    try {
        await db.insert(message).values(messages);
    } catch (error) {
        console.error("Failed to save messages:", error);
        throw new APIError("bad_request:database", "Failed to save messages");
    }
}

/**
 * Update a specific message's parts (for HITL continuation)
 * Appends new parts to existing message instead of replacing
 */
export async function updateMessageParts(
    existingMsg: ChatMessage,
    newParts: any[],
    gitCommitSha: string | null
): Promise<void> {
    try {
        const mergedParts = [...(existingMsg.parts as any[] || []), ...newParts];

        await db.update(message)
            .set({
                parts: mergedParts,
                gitCommitSha: gitCommitSha,
            })
            .where(eq(message.id, existingMsg.id));
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to update message parts:", error);
        throw new APIError("bad_request:database", "Failed to update message parts");
    }
}

/**
 * Update project visibility
 */
export async function updateProjectVisibilityAction(
    projectId: string,
    userId: string,
    visibility: "public" | "private"
): Promise<void> {
    try {
        const result = await db
            .update(projects)
            .set({ visibility })
            .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
            .returning();

        if (!result.length) {
            throw new APIError("not_found:chat", "Chat not found or access denied");
        }
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to update project visibility:", error);
        throw new APIError("bad_request:database", "Failed to update project visibility");
    }
}

/**
 * Get a single message by ID
 */
export async function getMessageByIdAction(id: string): Promise<DBMessage | null> {
    try {
        const [msg] = await db.select().from(message).where(eq(message.id, id));
        return msg || null;
    } catch (error) {
        console.error("Failed to get message by id:", error);
        throw new APIError("bad_request:database", "Failed to get message by id");
    }
}

/**
 * Delete trailing messages from a specific message onwards
 */
export async function deleteTrailingMessagesAction(messageId: string, userId: string): Promise<void> {
    try {
        const msg = await getMessageByIdAction(messageId);

        if (!msg) {
            throw new APIError("not_found:chat", "Message not found");
        }

        // Verify user owns the project
        const [project] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, msg.projectId));

        if (!project || project.userId !== userId) {
            throw new APIError("forbidden:chat", "Not authorized to delete messages");
        }

        const projectId = msg.projectId;
        const timestamp = msg.createdAt;

        const messagesToDelete = await db
            .select({ id: message.id })
            .from(message)
            .where(
                and(eq(message.projectId, projectId), gte(message.createdAt, timestamp))
            );

        const messageIds = messagesToDelete.map((currentMessage) => currentMessage.id);

        if (messageIds.length > 0) {
            await db
                .delete(message)
                .where(
                    and(eq(message.projectId, projectId), inArray(message.id, messageIds))
                );
        }
    } catch (error) {
        if (error instanceof APIError) throw error;
        console.error("Failed to delete trailing messages:", error);
        throw new APIError("bad_request:database", "Failed to delete trailing messages");
    }
}


export async function getStreamIdsByProjectId({ projectId }: { projectId: string }) {
    try {
        const streamIds = await db
            .select({ id: stream.id })
            .from(stream)
            .where(eq(stream.projectId, projectId))
            .orderBy(asc(stream.createdAt))
            .execute();

        return streamIds.map(({ id }) => id);
    } catch (_error) {
        throw new APIError(
            "bad_request:database",
            "Failed to get stream ids by project id"
        );
    }
}

export async function deleteStreamId(streamId: string, projectId: string): Promise<void> {
    try {
        await db.delete(stream).where(and(eq(stream.id, streamId), eq(stream.projectId, projectId)));
    } catch (error) {
        console.error("Failed to delete stream id:", error);
        throw new APIError("bad_request:database", "Failed to delete stream id");
    }
}