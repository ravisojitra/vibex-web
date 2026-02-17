import { createMCPClient } from "@ai-sdk/mcp";
import type { DecryptedIntegration } from "@/features/connections/services/integration.service";

/** MCP client type inferred from createMCPClient */
type MCPClient = Awaited<ReturnType<typeof createMCPClient>>;

/**
 * MCP Client wrapper with integration info
 */
export interface MCPClientInfo {
    integrationId: string;
    client: MCPClient;
}

/**
 * Result of creating MCP tools from integrations
 */
export interface MCPToolsResult {
    /** Combined tools from all MCP servers, prefixed with integration ID */
    tools: Record<string, unknown>;
    /** MCP clients for lifecycle management (close on stream end) */
    clients: MCPClientInfo[];
}

/**
 * Create MCP tools from OAuth integrations that have MCP servers configured
 *
 * For each OAuth integration with mcpServerUrl in metadata:
 * 1. Creates an MCP client with SSE transport
 * 2. Fetches available tools from the MCP server
 * 3. Prefixes tool names with integration ID (e.g., linear_list_issues)
 *
 * @param integrations - Decrypted OAuth integrations with access tokens
 * @returns Combined tools and clients for cleanup
 */
export async function createMCPToolsFromIntegrations(
    integrations: DecryptedIntegration[]
): Promise<MCPToolsResult> {
    const allTools: Record<string, unknown> = {};
    const clients: MCPClientInfo[] = [];

    for (const integration of integrations) {
        const mcpServerUrl = integration.metadata?.mcpServerUrl;
        if (!mcpServerUrl || !integration.accessToken) {
            continue;
        }

        try {
            console.log(`[MCP] Connecting to ${integration.integrationId} at ${mcpServerUrl}`);

            const client = await createMCPClient({
                transport: {
                    type: "sse",
                    url: `${mcpServerUrl}/sse`,
                    headers: {
                        Authorization: `Bearer ${integration.accessToken}`,
                    },
                },
            });

            clients.push({ integrationId: integration.integrationId, client });

            // Fetch tools from MCP server
            const tools = await client.tools();
            const toolCount = Object.keys(tools).length;
            console.log(`[MCP] ${integration.integrationId}: loaded ${toolCount} tools`);

            // Prefix tool names with integration ID for namespacing
            for (const [name, tool] of Object.entries(tools)) {
                const prefixedName = `${integration.integrationId}_${name}`;
                allTools[prefixedName] = tool;
            }
        } catch (error) {
            console.error(`[MCP] Failed to connect to ${integration.integrationId}:`, error);
            // Continue with other integrations - don't fail the whole request
        }
    }

    return { tools: allTools, clients };
}

/**
 * Close all MCP clients
 * Should be called when the chat stream ends
 */
export async function closeMCPClients(clients: MCPClientInfo[]): Promise<void> {
    const closePromises = clients.map(async ({ integrationId, client }) => {
        try {
            await client.close();
            console.log(`[MCP] Closed ${integrationId} client`);
        } catch (error) {
            console.error(`[MCP] Failed to close ${integrationId} client:`, error);
        }
    });

    await Promise.all(closePromises);
}
