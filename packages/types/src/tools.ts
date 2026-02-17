/**
 * Tool Types
 * Shared tool input/output type definitions for chat tools
 */

// ============================================================================
// File Operations
// ============================================================================

export type CreateFileTool = {
    input: {
        file_path: string;
        code: string;
    };
    output: {
        message: string;
    };
};

export type CreateMultiFileTool = {
    input: {
        file_paths: string[];
        codes: string[];
    };
    output: {
        message: string;
    };
};

export type EditFileTool = {
    input: {
        path: string;
        edit: string;
    };
    output: {
        message: string;
    };
};

export type ReadFileTool = {
    input: {
        file_path: string;
    };
    output: {
        content: string;
    };
};

export type DeleteFileTool = {
    input: {
        file_path: string;
    };
    output: {
        message: string;
    };
};

export type ListDirTool = {
    input: {
        relative_workspace_path: string;
        explanation: string;
    };
    output: {
        contents: string[];
    };
};

// ============================================================================
// Search Operations
// ============================================================================

export type GrepSearchTool = {
    input: {
        search_term: string;
        file_glob: string;
        case_insensitive: boolean;
    };
    output: {
        message: string;
    };
};

export type GlobSearchTool = {
    input: {
        glob_pattern: string;
        base_path: string;
    };
    output: {
        files: string[];
    };
};

export type CodebaseSearchTool = {
    input: {
        query: string;
    };
    output: {
        message: string;
    };
};

export type WebSearchTool = {
    input: {
        url: string;
        method: string;
        data: string;
        headers: string;
    };
    output: {
        response: string;
    };
};

export type KnowledgeBaseSearchTool = {
    input: {
        knowledge_base_ids: string[];
    };
    output: string;
};

// ============================================================================
// System Operations
// ============================================================================

export type NpmInstallTool = {
    input: {
        command: string;
    };
    output: {
        message: string;
    };
};

export type BashTool = {
    input: {
        command: string;
        description?: string;
    };
    output: {
        stdout: string;
        success: boolean;
        message: string;
    };
};

export type CurlTool = {
    input: {
        url: string;
        method: string;
        data: string;
        headers: string;
    };
    output: {
        response: string;
    };
};

// ============================================================================
// Task Management
// ============================================================================

export type TodoWriteTool = {
    input: {
        todos: Array<{
            id: string;
            content: string;
            status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
        }>;
        merge: boolean;
    };
    output: {
        success: boolean;
    };
};

export type RequestFulfilledTool = {
    input: {
        summary: string;
    };
    output: {
        success: boolean;
        summary: string;
    };
};

// ============================================================================
// User Interaction
// ============================================================================

export type AskUserToolField = {
    id: string;
    label: string;
    type: 'checkbox' | 'radio' | 'select' | 'text' | 'textarea';
    options?: Array<{
        label: string;
        value: string;
    }>;
    placeholder?: string;
};

export type AskUserTool = {
    input: {
        title: string;
        fields: AskUserToolField[];
    };
    output: {
        success: boolean;
        summary: string;
    };
};

export type AskEnvironmentalVariablesTool = {
    input: {
        variable_names: string[];
    };
    output: {
        status: "ENV_VARIABLES_PROVIDED" | "ENV_VARIABLES_CANCELLED";
    };
};

export type RequestSetupIntegrationTool = {
    input: {
        integrationId: string;
    };
    output: {
        status: 'INTEGRATION_CONFIGURED' | 'INTEGRATION_CANCELLED';
        integrationId: string;
        integrationName?: string;
    };
};

// ============================================================================
// Agent Tools
// ============================================================================

export type DatabaseAgentTool = {
    input: {
        prompt: string;
    };
    output: {
        success: boolean;
    };
};

export type AuthAgentTool = {
    input: {
        prompt: string;
        protected_routes: string[];
    };
    output: {
        success: boolean;
    };
};

export type PaymentsAgentTool = {
    input: {
        prompt: string;
    };
    output: {
        success: boolean;
        query: string;
        result: string;
    };
};

// ============================================================================
// Design Tools
// ============================================================================

export type DesignTemplate = {
    id: string;
    designSystem: string;
    websiteUrl: string;
    isInternal: boolean;
    metadata: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
};

export type DesignTemplateWithColors = DesignTemplate & {
    colors: { [key: string]: string };
    darkColors?: { [key: string]: string };
};

export type DesignSystemOptionId =
    | 'clone_website'
    | 'upload_document'
    | 'select_template'
    | 'define_own'
    | 'ai_recommend';

export type DesignSystemOptionInputType =
    | 'url'
    | 'file'
    | 'template_picker'
    | 'textarea'
    | 'auto';

export type DesignSystemOption = {
    id: DesignSystemOptionId;
    label: string;
    description: string;
    inputType: DesignSystemOptionInputType;
    inputPlaceholder?: string;
    icon: unknown; // ReactNode on client
    features: string[];
    acceptedFileTypes?: string[];
};

export type PRDDisplayTool = {
    input: {
        message: string;
    };
    output: {
        success: boolean;
        message: string;
        prd: string;
    };
};

export type ScrapeWebsiteDesignTool = {
    input: {
        websiteUrl: string;
    };
    output: {
        success: boolean;
        websiteUrl: string;
        designSystem: DesignTemplate;
    };
};

// ============================================================================
// Database Tools
// ============================================================================

export type ApplyMigrationToolOutput =
    | string
    | {
        status: 'success' | 'error';
        migrationName?: string;
        description?: string;
        message?: string;
        error?: string;
    };

export type ApplyMigrationTool = {
    input: {
        migrationName: string;
        sql: string;
        description: string;
    };
    output: ApplyMigrationToolOutput;
};

// ============================================================================
// ChatTools Union Type
// ============================================================================

export type ChatTools = {
    // File operations
    create_file: CreateFileTool;
    create_multiple_files: CreateMultiFileTool;
    edit_file: EditFileTool;
    read_file: ReadFileTool;
    delete_file: DeleteFileTool;
    list_dir: ListDirTool;

    // Search operations
    grep_search: GrepSearchTool;
    glob_search: GlobSearchTool;
    codebase_search: CodebaseSearchTool;
    web_search: WebSearchTool;

    // System operations
    npm_install: NpmInstallTool;
    bash: BashTool;
    curl: CurlTool;

    // Task management
    todo_write: TodoWriteTool;
    request_fulfilled: RequestFulfilledTool;

    // User interaction
    ask_user: AskUserTool;
    ask_environmental_variables: AskEnvironmentalVariablesTool;
    request_setup_integration: RequestSetupIntegrationTool;

    // Agent tools
    use_database_agent: DatabaseAgentTool;
    use_auth_agent: AuthAgentTool;

    // Design tools
    generate_prd: PRDDisplayTool;
    scrape_website_design: ScrapeWebsiteDesignTool;

    // Database tools
    apply_migration: ApplyMigrationTool;
};
