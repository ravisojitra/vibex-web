import type { ChatMessage } from '@/features/chat';
import type { ChatTools } from '@/features/chat/chat.types';
import type { tools } from '@/tools';
import {
    type Tool,
    type ToolSet,
    type UIMessageStreamWriter,
    getToolName,
    isToolUIPart,
    type UIDataTypes,
    type UIMessage,
    type InferUITools,
    type ModelMessage,
    type ToolExecutionOptions,
} from 'ai';
import { convertChatToModelMessages } from '@/context/convert-messages';

export type MyTools = InferUITools<typeof tools>;

// Define custom message type with data part schemas
export type HumanInTheLoopUIMessage = UIMessage<
    never, // metadata type
    UIDataTypes,
    MyTools
>;

// Approval string to be shared across frontend and backend
export const APPROVAL = {
    YES: 'Yes, confirmed.',
    NO: 'No, denied.',
} as const;

function isValidToolName<K extends PropertyKey, T extends object>(
    key: K,
    obj: T,
): key is K & keyof T {
    return key in obj;
}

export interface ToolContext {
    messages: ModelMessage[];
    toolCallId: string;
}

/**
 * Processes tool invocations where human input is required, executing tools when authorized.
 *
 * @param options - The function options
 * @param options.tools - Map of tool names to Tool instances that may expose execute functions
 * @param options.writer - UIMessageStream writer for sending results back to the client
 * @param options.messages - Array of messages to process
 * @param executionFunctions - Map of tool names to execute functions
 * @returns Promise resolving to the processed messages
 */
export async function processToolCalls<
    Tools extends ToolSet,
    ExecutableTools extends {
        [Tool in keyof Tools as Tools[Tool] extends { execute: Function }
        ? never
        : Tool]: Tools[Tool];
    },
>(
    {
        writer,
        messages,
    }: {
        tools: Tools; // used for type inference
        writer: UIMessageStreamWriter;
        messages: ChatMessage[]; // IMPORTANT: replace with your message type
    },
    executeFunctions: {
        [K in keyof Tools & keyof ExecutableTools]?: (
            args: ExecutableTools[K] extends Tool<infer P> ? P : never,
            context: ToolExecutionOptions,
        ) => Promise<any>;
    },
): Promise<ChatMessage[]> {
    const lastMessage = messages[messages.length - 1];
    const parts = lastMessage?.parts;
    if (!parts) return messages;

    const processedParts = await Promise.all(
        parts.map(async part => {
            // Only process tool invocations parts
            if (!isToolUIPart(part)) return part;

            const toolName = getToolName(part);

            // Only continue if we have an execute function for the tool (meaning it requires confirmation) and it's in a 'output-available' state
            if (!(toolName in executeFunctions) || part.state !== 'output-available')
                return part;

            let result;

            if (part.output === APPROVAL.YES) {
                // Get the tool and check if the tool has an execute function.
                if (
                    !isValidToolName(toolName, executeFunctions) ||
                    part.state !== 'output-available'
                ) {
                    return part;
                }

                const toolInstance = executeFunctions[toolName] as Tool['execute'];
                if (toolInstance) {
                    result = await toolInstance(part.input, {
                        messages: await convertChatToModelMessages(messages),
                        toolCallId: part.toolCallId,
                    });
                } else {
                    result = 'Error: No execute function found on tool';
                }
            } else if (part.output === APPROVAL.NO) {
                result = 'Error: User denied access to tool execution';
            } else {
                // For any unhandled responses, return the original part.
                return part;
            }

            // Forward updated tool result to the client.
            writer.write({
                type: 'tool-output-available',
                toolCallId: part.toolCallId,
                output: result,
            });

            // Return updated toolInvocation with the actual result.
            return {
                ...part,
                output: result,
            };
        }),
    );

    // Finally return the processed messages
    return [...messages.slice(0, -1), { ...lastMessage, parts: processedParts } as ChatMessage];
}

export function getToolsRequiringConfirmation<T extends ToolSet>(
    tools: T,
): string[] {
    return (Object.keys(tools) as (keyof T)[]).filter(key => {
        const maybeTool = tools[key];
        return typeof maybeTool?.execute !== 'function';
    }) as string[];
}
/**
 * Detects if the incoming message is a HITL continuation (user responding to tool confirmation).
 *
 * A HITL continuation is when:
 * 1. The message role is 'assistant' (re-sending the assistant message with tool result)
 * 2. The message contains tool UI parts in 'output-available' state
 *
 * @param message - The incoming message to check
 * @returns true if this is a HITL continuation, false otherwise
 */
export function isHITLContinuation(message: ChatMessage): boolean {
    if (message.role !== 'assistant') {
        return false;
    }

    return message.parts?.some(
        (part) => isToolUIPart<ChatTools>(part) && part.state === 'output-available',
    ) ?? false;
}

