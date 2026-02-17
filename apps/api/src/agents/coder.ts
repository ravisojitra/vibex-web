/**
 * Coder Agent Creator
 *
 * Creates the Coder agent for UI, components, pages, and implementation.
 * Implements the Tool Search pattern for dynamic MCP tool discovery.
 */

import { tools } from '@/tools';
import { hasToolCall, pruneMessages, type LanguageModel, type ToolSet } from 'ai';
import { repairToolCall } from '@/tools/repairs';
import { getCoderSystemPrompt } from '@/prompts/coder';
import { Agent } from './core/agent';
import type { AgentContext } from '@/features/chat/chat.types';
import { createSearchToolsTool } from '../tools/search-tools.tool';
export interface CoderAgentOptions {
    context: AgentContext;
    /** Optional MCP tools from OAuth integrations */
    mcpTools?: ToolSet;
}

export async function createCoderAgent(contextOrOptions: AgentContext | CoderAgentOptions, model: LanguageModel): Promise<Agent> {
    // Support both legacy (AgentContext) and new (CoderAgentOptions) signatures
    const isOptions = 'context' in contextOrOptions && contextOrOptions.context !== undefined;
    const context = isOptions ? (contextOrOptions as CoderAgentOptions).context : contextOrOptions as AgentContext;
    const mcpTools = isOptions ? (contextOrOptions as CoderAgentOptions).mcpTools : undefined;
    const projectData = context.projectData;
    const projectType = projectData?.projectType || 'web';

    // Get the system prompt (skills are now injected via ContextInjector, not here)
    const systemPrompt = getCoderSystemPrompt(projectType, context.projectBindings, context.projectConnections);

    // Base tools for the coder agent (always active)
    const baseTools: Record<string, any> = {
        // File operations
        read_file: tools.read_file,
        edit_file: tools.edit_file,
        create_file: tools.create_file,
        create_multiple_files: tools.create_multiple_files,
        delete_file: tools.delete_file,

        // Search and navigation
        bash: tools.bash,

        // Utilities
        curl: tools.curl,
        todo_write: tools.todo_write,
        ask_environmental_variables: tools.ask_environmental_variables,

        // Human in loop
        ask_user: tools.ask_user,
        request_setup_integration: tools.request_setup_integration,

        get_design_system: tools.get_design_system,
        use_search_agent: tools.use_search_agent,

        request_fulfilled: tools.request_fulfilled,

        // Memory
        update_memory: tools.update_memory,
    };

    if (!context.isUIRequest) {
        baseTools.use_backend_agent = tools.use_backend_agent
    }

    // Base tool names that are always active
    const baseToolNames = Object.keys(baseTools);

    // Add search_tools if MCP tools are provided
    if (mcpTools && Object.keys(mcpTools).length > 0) {
        baseTools.search_tools = createSearchToolsTool(mcpTools);
    }

    // All tools = base tools + search_tools + all MCP tools (but MCP tools start inactive)
    const allTools = mcpTools
        ? { ...baseTools, ...mcpTools }
        : baseTools;

    // Track which MCP tools have been activated by search_tools
    // This persists across steps within the same conversation
    const activatedMcpToolNames = new Set<string>();

    function getAvailableTools(value: unknown): Array<{ name: string }> | null {
        if (
            value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            'available_tools' in value &&
            Array.isArray((value as Record<string, unknown>).available_tools)
        ) {
            return (value as { available_tools: Array<{ name: string }> }).available_tools;
        }
        return null;
    }

    return new Agent({
        name: 'Coder',
        instructions: systemPrompt,
        model,
        tools: allTools, // ALL tools loaded, but filtered by activeTools
        stopWhen: hasToolCall('request_fulfilled'),
        temperature: 0.3,
        maxSteps: 100,
        experimental_context: context,
        prepareStep: (step) => {
            const { messages, model, stepNumber } = step;
            // Check if previous step called search_tools and activate discovered tools
            if (mcpTools) {
                const lastMessage = messages[messages.length - 1];

                if (lastMessage?.role === 'tool' && Array.isArray(lastMessage.content)) {
                    for (const part of lastMessage.content) {
                        if (
                            part.type === 'tool-result' &&
                            part.toolName === 'search_tools' &&
                            part.output?.type === 'json'
                        ) {
                            const tools = getAvailableTools(part.output.value);
                            if (tools) {
                                for (const tool of tools) {
                                    if (tool.name && !activatedMcpToolNames.has(tool.name)) {
                                        activatedMcpToolNames.add(tool.name);
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Prune reasoning for later steps to reduce context
            const processedMessages = stepNumber > 5
                ? pruneMessages({ messages, reasoning: 'all' })
                : messages;

            // If no MCP tools, just return base tools (no activeTools filtering needed)
            if (!mcpTools || Object.keys(mcpTools).length === 0) {
                return { messages: processedMessages, model };
            }

            // activeTools = base tools + search_tools + any discovered MCP tools
            // Only these tools are serialized and sent to the AI provider (saves tokens!)
            const activeTools = [
                ...baseToolNames,
                'search_tools',
                ...activatedMcpToolNames,
            ];

            return {
                model,
                messages: processedMessages,
                activeTools, // Only these tools are sent to AI provider
            };
        },
        onFinish: async (event) => {
            console.log('[Coder] Finished. Usage:', event.totalUsage);
        },
        experimental_repairToolCall: repairToolCall,
        providerOptions: {
            google: {
                thinkingConfig: {
                    thinkingLevel: 'low',
                    includeThoughts: true,
                },
            },
        },
    });
}
