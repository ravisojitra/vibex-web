// Action types
export type {
    ActionCategory,
    ActionType,
    Action,
    SelectedAction,
    CustomAction,
    CustomActionData,
    ActionReferencePart,
    ActionPreferences,
    ActionPreferencesData,
    ActionCategoryMeta,
    ActionsSyncResponse,
    CreateCustomActionInput,
    UpdateCustomActionInput,
} from "./actions";

// Error types
export type {
    ErrorType,
    Surface,
    ErrorCode,
    ErrorVisibility,
} from "./errors";

export {
    visibilityBySurface,
    ChatSDKError,
    getMessageByErrorCode,
    getStatusCodeByType,
} from "./errors";

// Tool types
export type {
    // File operations
    CreateFileTool,
    CreateMultiFileTool,
    EditFileTool,
    ReadFileTool,
    DeleteFileTool,
    ListDirTool,
    // Search operations
    GrepSearchTool,
    GlobSearchTool,
    CodebaseSearchTool,
    WebSearchTool,
    KnowledgeBaseSearchTool,
    // System operations
    NpmInstallTool,
    BashTool,
    CurlTool,
    // Task management
    TodoWriteTool,
    RequestFulfilledTool,
    // User interaction
    AskUserTool,
    AskUserToolField,
    AskEnvironmentalVariablesTool,
    RequestSetupIntegrationTool,
    // Agent tools
    DatabaseAgentTool,
    AuthAgentTool,
    PaymentsAgentTool,
    // Design tools
    DesignTemplate,
    DesignTemplateWithColors,
    DesignSystemOption,
    DesignSystemOptionId,
    DesignSystemOptionInputType,
    PRDDisplayTool,
    ScrapeWebsiteDesignTool,
    // Database tools
    ApplyMigrationTool,
    ApplyMigrationToolOutput,
    // Union type
    ChatTools,
} from "./tools";

// Chat types
export {
    messageMetadataSchema,
} from "./chat";

export type {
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
} from "./chat";

export type { IntegrationDefinition, IntegrationMetadata } from "./integrations"
