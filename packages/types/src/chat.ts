/**
 * Chat Types
 * Shared chat type definitions for web and API apps
 */

import { z } from "zod";
import type { UIMessage, LanguageModelUsage } from "ai";
import type { UsageData } from "tokenlens/helpers";
import type { ChatTools } from "./tools";

// ============================================================================
// Message Metadata
// ============================================================================

export const messageMetadataSchema = z.object({
    createdAt: z.string(),
    agentName: z.string().optional(),
    isToolApprovalFlow: z.boolean().optional(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

// ============================================================================
// Usage Types
// ============================================================================

/**
 * Server-merged usage: base usage + TokenLens summary + optional modelId
 */
export type AppUsage = LanguageModelUsage & UsageData & { modelId?: string };

// ============================================================================
// Custom UI Data Types
// ============================================================================
export type ToolState = "input-streaming" | "input-available" | "approval-requested" | "approval-responded" | "output-available" | "output-error" | "output-denied"

export type CustomUIDataTypes = {
    textDelta: string;
    imageDelta: string;
    sheetDelta: string;
    codeDelta: string;
    appendMessage: string;
    id: string;
    title: string;
    clear: null;
    finish: null;
    usage: AppUsage;

    // Agent events
    "agent-invoked": {
        agentName: string;
    };

    // Tool streaming
    "prd-tool-chunk": {
        delta: string;
    };
    "tool-response": {
        toolName: string;
        status: "streaming" | "complete";
        delta: string;
    };

    // Human-in-the-loop
    "hitl-tool-result": {
        toolCallId: string;
        toolName: string;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        result: any;
    };

    // Search agent progress
    "search-agent-progress": {
        delta: {
            type: string;
            toolCallId?: string;
            toolName?: string;
            input?: Record<string, unknown>;
        };
    };

    // Error handling
    "error-fix": {
        errorMessage: string;
        errorStack: string;
        navigationUrl?: string;
    };

    // Visual refinement
    "refinement-element": {
        componentName: string;
        file: string;
    };
};

// ============================================================================
// Chat Message
// ============================================================================

export type ChatMessage = UIMessage<
    MessageMetadata,
    CustomUIDataTypes,
    ChatTools
> & {
    gitCommitSha?: string;
};

// ============================================================================
// Attachments
// ============================================================================

export type Attachment = {
    name: string;
    url: string;
    contentType: string;
};

// ============================================================================
// Database Types
// ============================================================================

export type DBMessage = {
    id: string;
    chatId: string;
    role: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    parts: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    attachments: any;
    createdAt: Date;
    gitCommitSha?: string;
};

// ============================================================================
// Visibility & Platform
// ============================================================================

export type VisibilityType = "private" | "public" | "team";
export type Platform = "web" | "mobile";
export type ProjectType = "web" | "mobile" | "full-stack";

// ============================================================================
// Voting
// ============================================================================

export type Vote = {
    chatId: string;
    messageId: string;
    isUpvoted: boolean;
};

// ============================================================================
// Agent Types
// ============================================================================

export type AgentType = 'Planner' | 'Coder' | 'Database' | 'Auth' | 'Supervisor';

// ============================================================================
// File Types
// ============================================================================

export type GeneratedFile = {
    path: string;
    code: string;
};

export type FileReference = {
    path: string;
    name: string;
    isFolder?: boolean;
};

// ============================================================================
// Project Types
// ============================================================================

export type DBProject = {
    id: string;
    name: string;
    userId: string;
    visibility: VisibilityType;
    lastContext: AppUsage | null;
    createdAt: Date;
    gitRepositoryUrl?: string;
    gitBranch?: string;
    projectType: ProjectType;
    binding: {
        supabaseProjectRef: string;
        supabaseConnectionId: string;
        isCloudDatabase: boolean;
    };
};

// ============================================================================
// Legacy/Deprecated Types (for backwards compatibility)
// ============================================================================

export type DataPart = { type: "append-message"; message: string };

export type toolRequestFulfilled = {
    input: {
        summary: string;
    };
    output: {
        message: string;
        success: boolean;
        summary: string;
    };
};
