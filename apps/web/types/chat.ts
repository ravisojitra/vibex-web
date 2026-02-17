/**
 * Chat Types
 * Re-exports shared types from @vibex/types and adds web-specific types
 */

import type { ReactNode } from "react";
import type { UseChatHelpers } from "@ai-sdk/react";

// Re-export all shared types
export type {
    // Tool types
    CreateFileTool,
    CreateMultiFileTool,
    EditFileTool,
    ReadFileTool,
    DeleteFileTool,
    ListDirTool,
    GrepSearchTool,
    GlobSearchTool,
    CodebaseSearchTool,
    WebSearchTool,
    KnowledgeBaseSearchTool,
    NpmInstallTool,
    BashTool,
    CurlTool,
    TodoWriteTool,
    RequestFulfilledTool,
    AskUserTool,
    AskUserToolField,
    AskEnvironmentalVariablesTool,
    RequestSetupIntegrationTool,
    DatabaseAgentTool,
    AuthAgentTool,
    PaymentsAgentTool,
    DesignTemplate,
    DesignTemplateWithColors,
    DesignSystemOptionId,
    DesignSystemOptionInputType,
    PRDDisplayTool,
    ScrapeWebsiteDesignTool,
    ApplyMigrationTool,
    ApplyMigrationToolOutput,
    ChatTools,
    // Chat types
    MessageMetadata,
    AppUsage,
    CustomUIDataTypes,
    ChatMessage,
    Attachment,
    DBMessage,
    VisibilityType,
    Platform,
    ProjectType,
    Vote,
    AgentType,
    GeneratedFile,
    FileReference,
    DBProject,
    DataPart,
    toolRequestFulfilled,
} from "@vibex/types";

export { messageMetadataSchema } from "@vibex/types";

// ============================================================================
// Web-specific Types (require ReactNode or browser-specific deps)
// ============================================================================

import type { DesignSystemOptionId, DesignSystemOptionInputType } from "@vibex/types";

/**
 * Design system option with ReactNode icon (web-specific)
 */
export type DesignSystemOption = {
    id: DesignSystemOptionId;
    label: string;
    description: string;
    inputType: DesignSystemOptionInputType;
    inputPlaceholder?: string;
    icon: ReactNode;
    features: string[];
    acceptedFileTypes?: string[];
};

/**
 * Artifact types for the document editor
 */
export type ArtifactKind = any;

export type UIArtifact = {
    title: string;
    documentId: string;
    kind: ArtifactKind;
    content: string;
    isVisible: boolean;
    status: "streaming" | "idle";
    boundingBox: {
        top: number;
        left: number;
        width: number;
        height: number;
    };
};

/**
 * Artifact toolbar context for sendMessage
 */
export type ArtifactToolbarContext = {
    sendMessage: UseChatHelpers<import("@vibex/types").ChatMessage>["sendMessage"];
};

/**
 * Artifact toolbar item with ReactNode icon
 */
export type ArtifactToolbarItem = {
    description: string;
    icon: ReactNode;
    onClick: (context: ArtifactToolbarContext) => void;
};
