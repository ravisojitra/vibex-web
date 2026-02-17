/**
 * Chat Types for API
 * Imports shared types from @vibex/types and adds API-specific types
 */

import type { InferUITool, UIDataTypes, UIMessage, UIMessageStreamWriter, UITools } from "ai";
import type { tools } from "@/tools";
import type { Project, ProjectDatabaseBinding } from "@/lib/schema";
import type { FileUpload, Sandbox } from "@/sandbox";
import type { UsageStore, AggregatedUsage } from "@/lib/usage-store";
import type { DecryptedConnection } from "@/features/connections/services/connection.service";
import type { DecryptedIntegration } from "@/features/connections/services/integration.service";

// Re-export shared types
export type {
    DataPart,
    Attachment,
    VisibilityType,
    Platform,
    AppUsage,
} from "@vibex/types";

export { messageMetadataSchema } from "@vibex/types";

// Re-export usage types for frontend
export type { AggregatedUsage, CostUSD, ContextInfo } from "@/lib/usage-store";

// ============================================================================
// API-specific ChatTools (inferred from actual tool implementations)
// ============================================================================

/**
 * ChatTools inferred from tool implementations using InferUITool
 * This ensures type safety between tool implementations and their types
 */
export type ChatTools = {
    [K in keyof typeof tools]: InferUITool<(typeof tools)[K]>
};

// ============================================================================
// API-specific Custom UI Data Types
// ============================================================================

/**
 * Custom UI data types for API streaming
 * Uses AggregatedUsage from usage-store for detailed cost tracking
 */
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
    usage: AggregatedUsage;
    'agent-invoked': { agentName: string };
};

// ============================================================================
// API-specific Message Types
// ============================================================================

import { z } from "zod";

/**
 * Message metadata schema for API
 * Includes HITL continuation flag
 */
export const apiMessageMetadataSchema = z.object({
    isToolApprovalFlow: z.boolean().optional(),
});

export type MessageMetadata = z.infer<typeof apiMessageMetadataSchema>;

/**
 * Chat message type for API
 */
export type ChatMessage = UIMessage<
    MessageMetadata,
    CustomUIDataTypes,
    ChatTools
>;

// ============================================================================
// Agent Context Types (API-specific)
// ============================================================================

export type ContextConfig = {
    type: "ephemeral";
    sandboxId: string;
    projectData: Project;
    userId: string;
    files: FileUpload[];
};

export type ProjectConnections = {
    apiKeyConnections: DecryptedConnection[];
    oauthIntegrations: DecryptedIntegration[];
};

export type AgentContext = {
    projectData: Project;
    projectBindings: ProjectDatabaseBinding | null;
    projectConnections: ProjectConnections | null;
    userId: string;
    files: FileUpload[];
    fileChangesTracker: Map<string, { code: string; action: 'create' | 'update' | 'delete' }>;
    writer: UIMessageStreamWriter<UIMessage<unknown, UIDataTypes, UITools>>;
    sandbox: Sandbox;
    isFirstGeneration: boolean;
    usageStore?: UsageStore;
    abortSignal?: AbortSignal;
    isUIRequest: boolean
};

export function createContextConfig(context: AgentContext, sandboxId: string): ContextConfig {
    return {
        type: "ephemeral" as const,
        sandboxId,
        projectData: context.projectData,
        userId: context.userId,
        files: context.files,
    };
}
