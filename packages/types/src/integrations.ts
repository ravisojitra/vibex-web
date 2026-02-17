
export type AuthType = 'APIKEY' | 'OAUTH' | 'OAUTH_MCP';

export interface IntegrationRequirement {
    /** Display name for the field */
    name: string;
    /** Environment variable key (e.g., RESEND_API_KEY) */
    envKey: string;
    /** Validation rules */
    validation?: {
        /** Valid prefixes (e.g., ["re_"] for Resend) */
        prefixes?: string[];
        /** Regex pattern for validation */
        pattern?: string;
    };
    /** Link to documentation for getting this credential */
    helpUrl?: string;
}

export interface OAuthConfig {
    /** Authorization URL for OAuth flow */
    authorizeUrl: string;
    /** Token exchange URL */
    tokenUrl: string;
    /** Required OAuth scopes */
    scopes?: string[];
    /** Environment variable for client ID */
    clientIdEnvKey: string;
    /** Environment variable for client secret */
    clientSecretEnvKey: string;
    /** Additional authorization parameters */
    additionalAuthParams?: Record<string, string>;
}

export interface MCPConfig {
    /** MCP server URL (e.g., https://mcp.notion.com) */
    serverUrl: string;
    /** Required OAuth scopes */
    scopes?: string[];
}

export interface IntegrationDefinition {
    /** Unique identifier (e.g., "resend", "stripe") */
    id: string;
    /** Display name */
    name: string;
    /** Brief description of what this integration does */
    description: string;
    /** Integration category for grouping */
    category: 'email' | 'payments' | 'ai' | 'communication' | 'productivity' | 'storage' | 'analytics';
    /** Authentication type */
    authType: AuthType;
    /** Links to the skill folder ID in .skills/ */
    skillId: string;

    /** For APIKEY auth: list of required credentials */
    requirements?: IntegrationRequirement[];

    /** For OAUTH auth: standard OAuth configuration */
    oauthConfig?: OAuthConfig;

    /** For OAUTH_MCP auth: MCP server configuration */
    mcpConfig?: MCPConfig;

    /**
     * For OAUTH_MCP auth: Maps env var names to token fields
     * Used to sync OAuth tokens to sandbox .env.local for generated apps
     * Example: { LINEAR_ACCESS_TOKEN: 'accessToken' }
     */
    envSync?: Record<string, string>;

    /** Package to install (npm package name) */
    package?: string;
    /** Link to official documentation */
    docsUrl?: string;
}

export interface IntegrationMetadata {
    // Workspace/Organization info (Notion, Linear, etc.)
    workspaceId?: string;
    workspaceName?: string;
    workspaceIcon?: string;

    // User info from OAuth provider
    userId?: string;
    userName?: string;
    userEmail?: string;

    // Bot/App info (Notion bots, etc.)
    botId?: string;

    // MCP-specific
    mcpServerUrl?: string;

    // Any additional provider-specific data
    [key: string]: unknown;
}
