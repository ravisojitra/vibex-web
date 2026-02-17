import {
    createUIMessageStream,
    JsonToSseTransformStream,
} from "ai";
import {
    createResumableStreamContext,
    type ResumableStreamContext,
} from "resumable-stream";
import { generateUUID, convertToUIMessages } from "@/lib/utils";
import {
    createStreamId,
    saveMessages,
    updateMessageParts,
    deleteStreamId,
} from "./chat.actions";
import type { ChatMessage, ProjectConnections } from "./chat.types";
import { SyncService } from "../github";
import { RelaceService } from "@/features/relace";
import type { DBMessage, Project, ProjectDatabaseBinding } from "@/lib/schema";
import { SandboxFactory, getOrRecreateSandbox, type FileUpload } from "@/sandbox";
import { ContextManager, ContextInjector, type PlatformType } from "@/context";
import fs from "fs";
import { processToolCalls, isHITLContinuation as checkHITLContinuation } from "@/lib/hitl";
import { tools } from "@/tools";
import { createUsageStore } from "@/lib/usage-store";
import { waitUntil } from "@/lib/background-tasks";
import { getStreamManager } from "@/lib/resumable-redis-stream";
import { createCoderAgent } from "@/agents/coder";
import { createMCPToolsFromIntegrations, closeMCPClients, type MCPClientInfo } from "@/lib/mcp-tools";
import { fullstackCoderModel, uiCoderModel } from "@/lib/models";
import { SkillsService } from "@/features/skills";
import { MemoryService } from "@/lib/memory.service";
import { TokenService } from "@/features/billing";
import { isBillingEnabled } from "@/features/billing/utils/billing-guard";
import { MIN_TOKENS_REQUIRED } from "../billing/services/token.service";

let globalStreamContext: ResumableStreamContext | null = null;

export function getStreamContext() {
    if (!globalStreamContext) {
        try {
            globalStreamContext = createResumableStreamContext({
                waitUntil,
            });
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (errorMessage.includes("REDIS_URL")) {
                console.log(
                    " > Resumable streams are disabled due to missing REDIS_URL"
                );
            } else {
                console.error("Failed to create stream context:", error);
            }
        }
    }

    return globalStreamContext;
}

/**
 * Commits file changes and pushes to Relace (and GitHub if connected).
 * Relace is the source of truth - no more Supabase backup.
 */
async function commitFileChanges(
    projectData: Project,
    userId: string,
    fileChanges: { path: string, code: string, action: 'create' | 'update' | 'delete' }[]
): Promise<string | null> {
    const fileChangeCount = fileChanges.length;
    if (fileChangeCount === 0) return null;

    try {
        console.log(`[ChatService] Committing ${fileChangeCount} file changes...`);
        const commitMessage = `Generated ${fileChangeCount} file(s)`;

        // SyncService now handles pushing to both Relace (origin) and GitHub (if connected)
        const result = await SyncService.commitAndPushToGitHub(projectData, userId, commitMessage);

        if (result.success && result.commitSha) {
            console.log(`[ChatService] Files committed successfully. SHA: ${result.commitSha}`);
            return result.commitSha;
        } else {
            console.error("[ChatService] Failed to commit files:", result.error);
            return null;
        }
    } catch (error) {
        console.error("[ChatService] Failed to commit files:", error);
        return null;
    }
}

/**
 * Load project files from Relace or sandbox
 * Relace is the source of truth for all file storage
 */
async function loadProjectFiles(
    projectData: Project,
    isFirstGeneration: boolean,
    sandbox: Awaited<ReturnType<typeof SandboxFactory.getInstance>>
): Promise<FileUpload[]> {
    if (isFirstGeneration) {
        return [];
    }

    // Read from Relace (source of truth)
    if (projectData.relaceRepoId) {
        try {
            const files = await RelaceService.readFiles(projectData.relaceRepoId);
            if (files.length > 0) {
                console.log(`[ChatService] Loaded ${files.length} files from Relace`);
                return files;
            }
        } catch (error) {
            console.error("[ChatService] Failed to read from Relace:", error);
        }
    }

    // Fallback to sandbox read
    console.log("[ChatService] Falling back to sandbox file read");
    return await sandbox.readAllFiles();
}

export async function createChatStream({
    projectId,
    message,
    selectedChatModel,
    userId,
    projectData,
    existingMessages = [],
    projectBindings,
    projectConnections,
    abortSignal,
    messages: uiMessages
}: {
    projectId: string;
    message: ChatMessage;
    selectedChatModel: string;
    userId: string;
    projectData: Project;
    existingMessages?: DBMessage[];
    projectBindings: ProjectDatabaseBinding | null;
    projectConnections: ProjectConnections | null;
    abortSignal?: AbortSignal;
    messages?: ChatMessage[]
}): Promise<Response> {
    // Check if user has sufficient tokens before processing (skip in open-source mode)
    if (isBillingEnabled()) {
        const hasSufficientTokens = await TokenService.hasSufficientTokens(userId, MIN_TOKENS_REQUIRED);
        if (!hasSufficientTokens) {
            const currentBalance = await TokenService.getBalance(userId);
            console.log(`[Chat] User ${userId} has insufficient tokens. Balance: ${currentBalance}, Required: ${MIN_TOKENS_REQUIRED}`);

            // Return a 402 Payment Required with error details
            return new Response(
                JSON.stringify({
                    code: "INSUFFICIENT_TOKENS",
                    message: `Insufficient tokens. You have ${currentBalance.toLocaleString()} tokens, but need at least ${MIN_TOKENS_REQUIRED.toLocaleString()} to continue.`,
                    currentBalance,
                    requiredTokens: MIN_TOKENS_REQUIRED,
                }),
                {
                    status: 402,
                    headers: {
                        'Content-Type': 'application/json',
                    },
                }
            );
        }
    }

    // Check if this is first code generation (no commits yet)
    const isFirstGeneration = existingMessages.every(msg => msg.gitCommitSha === null || msg.gitCommitSha === undefined);
    const isUIOnlyProject = projectData.boilerplate === "web-ui-only"

    // Prepare IDs and load sandbox files in parallel (messages already fetched with project)

    const sandbox = await getOrRecreateSandbox(projectData);
    const files = await loadProjectFiles(projectData, isFirstGeneration, sandbox);

    // Check if this is a tool approval flow (all messages sent)
    const isToolApprovalFlow = checkHITLContinuation(message)

    // TODO : rename tool approval flow to HITL
    const messages = isToolApprovalFlow ?
        uiMessages as ChatMessage[] :
        [...convertToUIMessages(existingMessages), message as ChatMessage];


    // Only save user messages to the database (not tool approval responses)
    if (message?.role === "user") {
        await saveMessages({
            messages: [
                {
                    id: message.id,
                    role: "user",
                    parts: message.parts,
                    attachments: [],
                    createdAt: new Date(),
                    metadata: {},
                    gitCommitSha: null,
                    projectId,
                    usage: null
                },
            ],
        });
    }

    // Save stream ID BEFORE creating the stream
    const streamId = generateUUID();
    await createStreamId(streamId, projectId);

    let commitSha: string | null = null;
    const fileChangesTracker = new Map<string, { code: string; action: 'create' | 'update' | 'delete' }>();
    const usageStore = createUsageStore();
    await usageStore.initialize();

    // MCP clients for lifecycle management
    let mcpClients: MCPClientInfo[] = [];

    // Setup abort handling
    let isAborted = false;
    const handleAbort = async () => {
        isAborted = true;
        try {
            await SyncService.resetChanges(projectData);
            console.log(`[Stream ${streamId}] Sandbox reset complete`);
        } catch (error) {
            console.error(`[Stream ${streamId}] Failed to reset sandbox:`, error);
        }
    };

    if (abortSignal) {
        abortSignal.addEventListener('abort', handleAbort);
    }

    const stream = createUIMessageStream({
        // // Pass original messages for tool approval continuation
        // originalMessages: isToolApprovalFlow ? messages : undefined,
        execute: async ({ writer }) => {
            try {
                // Check if already aborted
                if (isAborted) {
                    return;
                }

                let processedMessages = await processToolCalls(
                    { tools, writer, messages },
                    {
                        ask_environmental_variables: async ({ variable_names }) => {
                            // Handle env variable confirmation
                            return `environment variables ${variable_names.join(", ")} have been provided and updated in the .env.local file, don't read it.`;
                        },
                        ask_user: async ({ title, fields }) => {
                            return `user has been asked for input and the response has been provided. title: ${title}, fields: ${JSON.stringify(fields)}`;
                        },
                        connect_supabase: async () => {
                            return `supabase has been connected.`;
                        },
                        request_setup_integration: async ({ integrationId }) => {
                            // Handle integration setup completion
                            return `Successfully connected the ${integrationId} integration. The integration is now ready to use. You can call search_tools to discover available tools for this integration.`;
                        },
                    }
                );

                const contextManager = new ContextManager();
                const contextInjector = new ContextInjector();
                console.time("-----context preparation-----")

                console.log("======= if first gen ========", isFirstGeneration)

                // Step 1: Process messages (analysis, pruning, reranking)
                const contextResult = await contextManager.prepare({
                    messages: processedMessages,
                    project: projectData,
                    files,
                    options: {
                        isFirstGeneration,
                        isToolApprovalFlow,
                        maxTurns: 5,
                        enableReranking: true,
                        rerankTokenLimit: 4096,
                    },
                });

                // Step 2: Load skills and memory in parallel
                const projectType: PlatformType = (projectData.projectType as PlatformType) || 'web';
                const [skills, memories] = await Promise.all([
                    SkillsService.getSkillsForContext(),
                    MemoryService.loadMemory(projectId),
                ]);

                // Step 3: Inject context (ALWAYS runs - runtime, platform, skills, files, memory)
                // Extract needsAuth from project metadata (defaults to false if not set)
                const needsAuth = (projectData.metadata as Record<string, unknown>)?.needsAuth === true;

                const injectorResult = await contextInjector.inject(contextResult.messages, {
                    projectType,
                    isFirstGeneration,
                    projectContext: {
                        isUIOnly: isUIOnlyProject,
                        needsAuth,
                        databaseBindings: projectBindings,
                    },
                    sandbox,
                    files: contextResult.rerankedFiles,
                    memory: MemoryService.formatForContext(memories),
                    skills,
                });

                console.timeEnd("-----context preparation-----")
                const enrichedMessages = injectorResult.messages;

                console.log("📊 Context Stats:", {
                    analysis: contextResult.analysis,
                    injected: injectorResult.stats.injected,
                    cached: injectorResult.stats.cached,
                });

                // Create MCP tools from OAuth integrations
                let mcpTools = {};
                if (projectConnections?.oauthIntegrations?.length) {
                    console.log(`[Stream] Creating MCP tools from ${projectConnections.oauthIntegrations.length} integrations`);
                    const mcpResult = await createMCPToolsFromIntegrations(projectConnections.oauthIntegrations);
                    mcpTools = mcpResult.tools;
                    mcpClients = mcpResult.clients;
                    console.log(`[Stream] Created ${Object.keys(mcpTools).length} MCP tools`);
                }

                let model = isUIOnlyProject && isFirstGeneration ? "ui" : "fullstack"
                if (contextResult.analysis?.requestType === "ui_change") {
                    model = "ui"
                }
                console.log("==".repeat(30))
                console.log(model)
                console.log("==".repeat(30))

                const coderAgent = await createCoderAgent({
                    context: {
                        files,
                        userId,
                        writer,
                        sandbox,
                        projectData,
                        fileChangesTracker,
                        isFirstGeneration,
                        usageStore,
                        projectBindings,
                        projectConnections,
                        abortSignal,
                        isUIRequest: contextResult.analysis?.requestType === "ui_change"
                    },
                    mcpTools, // MCP tools for dynamic discovery via search_tools
                }, model === "ui" ? uiCoderModel : fullstackCoderModel
                )

                const stream = await coderAgent.stream(enrichedMessages);

                writer.write({
                    type: 'data-agent-invoked',
                    data: { agentName: "coder" },
                });


                for await (const uiEvent of stream.toUIMessageStream()) {
                    if (isAborted) {
                        break;
                    }

                    if (uiEvent.type !== 'finish') {
                        writer.write(uiEvent as any);
                    }
                }
                await stream.consumeStream()

                const allFileChanges = Array.from(fileChangesTracker.entries()).map(([path, { code, action }]) => [{ path, code, action }])?.flat() || [];

                // Only commit if not aborted
                if (!isAborted && allFileChanges.length > 0) {
                    commitSha = await commitFileChanges(
                        projectData,
                        userId,
                        allFileChanges
                    );
                }

                const aggregatedUsage = usageStore.aggregate();

                writer.write({
                    type: "data-usage",
                    data: aggregatedUsage,
                });
            } catch (error) {
                console.error("Error in stream execute:", error);
                throw error;
            }
        },
        generateId: isToolApprovalFlow ? () => message.id : generateUUID,
        onFinish: async ({ messages: finishedMessages }) => {
            if (abortSignal) {
                abortSignal.removeEventListener('abort', handleAbort);
            }

            // Close MCP clients
            if (mcpClients.length > 0) {
                console.log(`[Stream] Closing ${mcpClients.length} MCP clients`);
                await closeMCPClients(mcpClients);
            }

            // Mark stream as complete in Redis
            const streamManager = getStreamManager();
            if (streamManager) {
                await streamManager.isStreamActive(streamId);
            }
            // Clean up stream ID from DB
            await deleteStreamId(streamId, projectId);

            if (isAborted) {
                return;
            }

            const aggregatedUsage = usageStore.aggregate();

            // Deduct tokens based on actual usage (using normalized tokens for billing)
            if (isBillingEnabled()) {
                // Calculate normalized tokens using model multipliers
                const normalizedUsage = usageStore.getNormalizedTokens();
                console.log({ normalizedUsage: JSON.stringify(normalizedUsage, null, 2) })
                const tokensToDeduct = normalizedUsage.total;
                console.log({ tokensToDeduct })

                if (tokensToDeduct > 0) {
                    const newBalance = await TokenService.deductTokens(userId, tokensToDeduct, {
                        projectId,
                    });
                    console.log(
                        `[Chat] Deducted ${tokensToDeduct} normalized tokens from user ${userId}. ` +
                        `Raw tokens: ${normalizedUsage.rawTotal}. New balance: ${newBalance}`
                    );
                }
            }

            if (isToolApprovalFlow) {
                if (message.id) {
                    const newParts: any[] = [];
                    for (const msg of finishedMessages) {
                        if (msg.role === "assistant" && msg.parts) {
                            newParts.push(...msg.parts);
                        }
                    }
                    if (newParts.length > 0) {
                        await updateMessageParts(message, newParts, commitSha);
                    }
                }
                return;
            } else if (finishedMessages.length > 0) {
                // save user message only if request was successfully completed.
                await saveMessages({
                    messages: [
                        ...finishedMessages.map(msg => ({
                            id: msg.id || generateUUID(),
                            role: msg.role,
                            parts: msg.parts,
                            projectId,
                            createdAt: new Date(),
                            attachments: [],
                            gitCommitSha: commitSha,
                            metadata: msg.metadata ?? {},
                            usage: aggregatedUsage,
                        }))]
                });
            }
        },
        onError: (error) => {
            if (abortSignal) {
                abortSignal.removeEventListener('abort', handleAbort);
            }

            // Close MCP clients on error (fire and forget)
            if (mcpClients.length > 0) {
                closeMCPClients(mcpClients).catch(console.error);
            }

            deleteStreamId(streamId, projectId).catch(console.error);
            if (isAborted || error instanceof Error && error.name === 'AbortError') {
                return "Stream stopped by user.";
            }
            return "Oops, an error occurred!";
        },
    });

    const sseStream = stream.pipeThrough(new JsonToSseTransformStream());
    const streamManager = getStreamManager();

    const headers = {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    };

    if (streamManager) {
        const resumableStream = streamManager.createStream(streamId, sseStream);
        return new Response(resumableStream, {
            headers: { ...headers, 'X-Vercel-AI-UI-Message-Stream': 'v1' },
        });
    }

    return new Response(sseStream as unknown as ReadableStream<Uint8Array>, { headers });
}

