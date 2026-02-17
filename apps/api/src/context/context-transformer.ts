import type { ChatMessage } from '@/features/chat/chat.types';
import { type ModelMessage } from 'ai';

/**
 * ============================================
 * MANUS-STYLE CONTEXT COMPACTION
 * ============================================
 * 
 * This implementation follows Manus's context engineering approach:
 * @see https://rlancemartin.github.io/2025/10/15/manus/
 * 
 * Also incorporates 12-factor agents principles:
 * @see https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-03-own-your-context-window.md
 * 
 * ## The Problem
 * Tool results accumulate in context and cause:
 * - Token explosion (full file contents, command outputs)
 * - Context rot (LLM performance degrades with growing context)
 * - Attention budget depletion
 * 
 * ## The Solution: Manus-Style Compaction
 * 
 * Tool results become **simple one-line references**:
 * - Full content is available in the sandbox filesystem
 * - Compact reference tells agent where to retrieve if needed
 * - Newer results stay full, older results get compacted
 * 
 * ## Example Transformation
 * 
 * BEFORE (Verbose):
 * ```
 * ▸ Agent Created File
 *   path: "app/page.tsx"
 *   content: |
 *     export default function Page() {
 *       return <div>Hello World</div>
 *     }
 *   ─ Result: success
 * ```
 * 
 * AFTER (Manus-Style Compact):
 * ```
 * ✓ File created at "app/page.tsx". Retrieve content with read_file if needed.
 * ```
 * 
 * ## Compaction Rules
 * 
 * | Tool | Compact Format |
 * |------|----------------|
 * | read_file | ✓ File "path" read successfully. Retrieve content with read_file if needed. |
 * | edit_file | ✓ File "path" edited successfully. |
 * | create_file | ✓ File created at "path". Retrieve content with read_file if needed. |
 * | create_multiple_files | ✓ N files created: "path1", "path2", ... |
 * | delete_file | ✓ File "path" deleted. |
 * | npm_install | ✓ Packages installed: package-name |
 * | execute_terminal_command | ✓ Command executed: "cmd". Retrieve output with terminal if needed. |
 * | web_search | ✓ Web search completed for "query". Results available. |
 * | curl | ✓ API request to "url" completed. Retrieve response if needed. |
 * 
 * ## Benefits
 * 1. **Massive Token Reduction**: 80-90% reduction for file operations
 * 2. **Retrievable**: Agent can still access full content when needed
 * 3. **Clear Status**: ✓/✗ markers show success/failure at a glance
 * 4. **Scalable**: Context stays manageable even with 50+ tool calls
 * 
 * ## Usage
 * ```typescript
 * const transformer = new ContextTransformer({
 *   enableCompression: true,
 *   summarizeToolResults: ['read_file', 'edit_file', 'create_file', ...],
 * });
 * 
 * const compressed = transformer.transform(messages);
 * ```
 */

/**
 * Configuration for context transformation
 */
export interface TransformerConfig {
    /** Tools whose call history should be excluded (only final results matter) */
    excludeToolHistory: string[];
    /** Tools whose results should be summarized instead of full output */
    summarizeToolResults: string[];
    /** Whether to enable XML-style compression */
    enableCompression: boolean;
    /** Whether to merge consecutive messages from same role */
    mergeConsecutiveMessages: boolean;
}

/**
 * Default configuration following 12-factor agents principles
 */
export const DEFAULT_TRANSFORMER_CONFIG: TransformerConfig = {
    // Tools that don't add value in conversation history
    excludeToolHistory: [
        'list_dir',           // File listing - only results matter
        'glob_search',        // Glob search - only matched files matter
        'grep_search',        // Text search - only findings matter
        'codebase_search',    // Semantic search - only results matter
        'todo_write',         // TODO tracking - internal progress
        'request_fulfilled',  // Confirmation messages - just noise
        'ask_user',           // User prompts - once answered, not needed in history
    ],

    // Tools whose results should be summarized instead of full output
    summarizeToolResults: [
        'read_file',          // Show "Read: path" instead of full content
        'edit_file',          // Show "Edited: path" instead of full diff
        'create_file',        // Show "Created: path" instead of full content
        'create_multiple_files', // Show "Created N files" instead of full content
        'delete_file',        // Show "Deleted: path" instead of full details
        'execute_terminal_command', // Truncate long output
        'web_search',         // Truncate search results
        'curl',               // Truncate API responses
        'npm_install',        // Show "Installed N packages" instead of full log
    ],

    enableCompression: true,
    mergeConsecutiveMessages: true,
};

/**
 * ContextTransformer - Transforms messages into 12-factor agents format
 * 
 * Converts standard message format into:
 * - Structured text format (not XML to avoid conflicts with tool outputs)
 * - Compressed tool call representation
 * - Filtered tool history
 * - Token-efficient formatting
 */
export class ContextTransformer {
    private config: TransformerConfig;

    constructor(config: Partial<TransformerConfig> = {}) {
        this.config = { ...DEFAULT_TRANSFORMER_CONFIG, ...config };
    }

    /**
     * Transform messages into compressed XML-style format
     */
    transform(messages: ChatMessage[]): ChatMessage[] {
        try {
            if (!this.config.enableCompression) {
                // No transformation - just ensure messages are in correct format
                return messages;
            }

            console.log(`🔄 Transforming ${messages.length} messages into compressed format...`);
            console.time('context-transformation');

            // Step 1: Filter out excluded tools
            const filtered = this.filterToolHistory(messages);

            // Step 2: Transform to structured text format
            const transformed = this.compressToStructuredText(filtered);

            console.timeEnd('context-transformation');
            console.log(`✅ Transformed: ${messages.length} → ${transformed.length} messages`);

            return transformed;
        } catch (error) {
            console.error('❌ Error in context transformation:', error);
            // Fallback: return messages in safe format
            return messages;
        }
    }

    /**
     * Filter out tool calls that don't add value to context
     */
    private filterToolHistory(messages: ChatMessage[]): ChatMessage[] {
        return messages.map(msg => {
            if (msg.role !== 'assistant') return msg;

            // If message doesn't have parts (already converted), return as-is
            if (!msg.parts || !Array.isArray(msg.parts)) return msg;

            // Filter parts to exclude certain tool calls
            const filteredParts = msg.parts.filter((part: any) => {
                // Keep non-tool parts
                if (!part.type?.startsWith('tool-')) return true;

                // Extract tool name from type (e.g., "tool-read_file" -> "read_file")
                const toolName = part.type.replace('tool-', '');

                // Exclude if in exclusion list
                return !this.config.excludeToolHistory.includes(toolName);
            });

            return {
                ...msg,
                parts: filteredParts,
            };
        });
    }

    /**
     * Compress messages into structured text format
     * 
     * Transforms tool calls into readable format:
     *   tool-call part + tool-result → "▸ Agent [Action]" with input/output
     */
    private compressToStructuredText(messages: ChatMessage[]): ChatMessage[] {
        return messages.map(msg => {
            if (msg.role === 'assistant') {
                // Transform assistant messages with tool calls
                return this.compressAssistantMessage(msg);
            }
            return msg
        });
    }

    /**
     * Compress assistant message by transforming tool calls to XML
     */
    private compressAssistantMessage(msg: ChatMessage): ChatMessage {
        // If message already has content string, it's already converted
        if ('content' in msg && typeof msg.content === 'string') {
            return msg;
        }

        if (msg.role === 'user' || msg.role === 'system') {
            return msg;
        }

        // If no parts, convert to simple text message
        if (!msg.parts || !Array.isArray(msg.parts)) {
            return msg
        }

        const compressedContent: string[] = [];

        for (const part of msg.parts) {
            if (part.type === 'text') {
                // Keep text as-is
                if (part.text?.trim()) {
                    compressedContent.push(part.text);
                }
            } else if (part.type?.startsWith('tool-')) {
                // Transform tool call to structured text format
                const toolName = part.type.replace('tool-', '');
                const formattedBlock = this.toolToStructuredText(toolName, part);
                compressedContent.push(formattedBlock);
            }
        }

        // Return compressed message with XML content as ModelMessage
        return {
            role: msg.role,
            parts: [{
                type: 'text',
                text: compressedContent.join('\n\n')
            }],
            id: msg.id,
        };
    }

    /**
     * Convert tool call to structured text format (Manus-style compaction)
     * 
     * Manus approach: Tool results become simple one-line references
     * - "File created at [path], retrieve if needed"
     * - "File [path] deleted"
     * - "Command executed: [cmd], retrieve output if needed"
     * 
     * @see https://rlancemartin.github.io/2025/10/15/manus/
     */
    private toolToStructuredText(toolName: string, part: any): string {
        const input = part.input || part.args;
        const output = part.output || part.result;

        // For tools in summarizeToolResults, use Manus-style compact format
        if (this.config.summarizeToolResults.includes(toolName)) {
            return this.toManusCompactFormat(toolName, input, output);
        }

        // For other tools, use the original verbose format
        const lines: string[] = [];
        const actionLabel = this.getActionLabel(toolName);

        lines.push(`▸ ${actionLabel}`);

        if (input) {
            const inputContent = this.formatInputAsYAML(input, toolName);
            const indentedInput = inputContent
                .split('\n')
                .map(line => `  ${line}`)
                .join('\n');
            lines.push(indentedInput);
        }

        if (output) {
            const outputContent = this.formatOutputAsYAML(output, toolName);
            lines.push(`  ─ Result:`);
            const indentedOutput = outputContent
                .split('\n')
                .map(line => `    ${line}`)
                .join('\n');
            lines.push(indentedOutput);
        }

        return lines.join('\n');
    }

    /**
     * Manus-style compact format for tool results
     * 
     * Instead of verbose output, return a single-line reference:
     * - File operations → "File [path] created/edited/deleted"
     * - Commands → "Command executed, retrieve output if needed"
     * 
     * Each tool's success/error is determined by its own `success` field.
     */
    private toManusCompactFormat(toolName: string, input: any, output: any): string {
        switch (toolName) {
            case 'read_file': {
                const path = input?.file_path || 'unknown';
                // read_file: { success: boolean, content: string, message?: string }
                if (output?.success === false) {
                    return `✗ Failed to read file "${path}": ${output?.message || 'file not found'}`;
                }
                return `✓ File "${path}" read successfully. Retrieve content with read_file if needed.`;
            }

            case 'edit_file': {
                const path = input?.path || 'unknown';
                // edit_file: { success: boolean, message: string }
                if (output?.success === false) {
                    return `✗ Failed to edit file "${path}": ${output?.message || 'unknown error'}`;
                }
                return `✓ File "${path}" edited successfully.`;
            }

            case 'create_file': {
                const path = input?.file_path || 'unknown';
                // create_file: { success: boolean, message: string }
                if (output?.success === false) {
                    return `✗ Failed to create file "${path}": ${output?.message || 'unknown error'}`;
                }
                return `✓ File created at "${path}". Retrieve content with read_file if needed.`;
            }

            case 'create_multiple_files': {
                const paths = input?.file_paths || [];
                // create_multiple_files: { success: boolean, message: string }
                if (output?.success === false) {
                    return `✗ Failed to create files: ${output?.message || 'unknown error'}`;
                }
                if (paths.length <= 3) {
                    return `✓ Files created: ${paths.map((p: string) => `"${p}"`).join(', ')}. Retrieve with read_file if needed.`;
                }
                return `✓ ${paths.length} files created: "${paths[0]}", "${paths[1]}", ... Retrieve with read_file if needed.`;
            }

            case 'delete_file': {
                const path = input?.file_path || 'unknown';
                // delete_file: { success: boolean, message: string }
                if (output?.success === false) {
                    return `✗ Failed to delete file "${path}": ${output?.message || 'unknown error'}`;
                }
                return `✓ File "${path}" deleted.`;
            }

            case 'npm_install': {
                const command = input?.command || 'npm install';
                // npm_install: { success: boolean, message: string }
                if (output?.success === false) {
                    return `✗ Failed to run "${command}": ${output?.message || 'unknown error'}`;
                }
                // Extract package names from command if possible
                const packages = command.replace(/npm\s+install\s*/i, '').trim();
                if (packages) {
                    return `✓ Packages installed: ${packages}`;
                }
                return `✓ Dependencies installed successfully.`;
            }

            case 'execute_terminal_command': {
                const command = input?.command || 'unknown';
                // execute_terminal_command: { success: boolean, stdout: string, exitCode: number, message?: string }
                if (output?.success === false) {
                    const exitCode = output?.exitCode;
                    const errorSnippet = output?.stdout?.substring(0, 100) || output?.message || '';
                    return `✗ Command "${command}" failed${exitCode !== undefined ? ` (exit ${exitCode})` : ''}${errorSnippet ? `: ${errorSnippet}...` : ''}`;
                }
                return `✓ Command executed: "${command}". Retrieve output with terminal if needed.`;
            }

            case 'web_search': {
                const query = input?.search_term || input?.query || 'unknown';
                // web_search: { success: boolean, results: any[] }
                if (output?.success === false) {
                    return `✗ Web search failed for "${query}"`;
                }
                return `✓ Web search completed for "${query}". Results available.`;
            }

            case 'curl': {
                const url = input?.url || 'unknown';
                // curl: { success: boolean, response: string }
                if (output?.success === false) {
                    return `✗ API request to "${url}" failed: ${output?.message || 'unknown error'}`;
                }
                return `✓ API request to "${url}" completed. Retrieve response if needed.`;
            }

            default: {
                // Fallback for any other tools - check success field if present
                if (output?.success === false) {
                    return `✗ ${toolName} failed: ${output?.message || 'unknown error'}`;
                }
                return `✓ ${toolName} completed successfully.`;
            }
        }
    }

    /**
     * Get human-readable action label for tool name
     */
    private getActionLabel(toolName: string): string {
        const labels: Record<string, string> = {
            // File operations
            'read_file': 'Agent Read File',
            'edit_file': 'Agent Edited File',
            'create_file': 'Agent Created File',
            'create_multiple_files': 'Agent Created Multiple Files',
            'delete_file': 'Agent Deleted File',
            'list_dir': 'Agent Listed Directory',
            'glob_search': 'Agent Searched Files',
            'grep_search': 'Agent Searched Code',
            'codebase_search': 'Agent Searched Codebase',

            // Terminal operations
            'execute_terminal_command': 'Agent Executed Command',
            'npm_install': 'Agent Installed Packages',

            // Web operations
            'web_search': 'Agent Web Search',
            'curl': 'Agent API Request',

            // Other operations
            'todo_write': 'Agent Updated Tasks',
            'request_fulfilled': 'Agent Completed Request',
            'ask_user': 'Agent Asked User',
        };

        // Return mapped label or format the tool name nicely
        if (labels[toolName]) {
            return labels[toolName];
        }

        // Convert snake_case to Title Case
        return 'Agent ' + toolName
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }


    /**
     * Format input as YAML-style (more compact than JSON)
     */
    private formatInputAsYAML(input: any, toolName: string): string {
        if (typeof input === 'string') return input;
        if (typeof input === 'number' || typeof input === 'boolean') return String(input);

        // Convert object to YAML-like format
        const lines: string[] = [];
        for (const [key, value] of Object.entries(input)) {
            if (typeof value === 'string') {
                // Check if multi-line string
                if (value.includes('\n')) {
                    lines.push(`${key}: |\n${this.indent(value, 2)}`);
                } else {
                    lines.push(`${key}: "${value}"`);
                }
            } else if (Array.isArray(value)) {
                lines.push(`${key}:`);
                for (const item of value) {
                    lines.push(`  - ${typeof item === 'object' ? JSON.stringify(item) : item}`);
                }
            } else if (typeof value === 'object' && value !== null) {
                // Nested object
                lines.push(`${key}: ${JSON.stringify(value)}`);
            } else {
                lines.push(`${key}: ${value}`);
            }
        }
        return lines.join('\n');
    }

    /**
     * Format output as YAML-style
     */
    private formatOutputAsYAML(output: any, toolName: string): string {
        if (typeof output === 'string') return output;
        if (typeof output === 'number' || typeof output === 'boolean') return String(output);

        // For objects, use compact YAML format
        return this.formatInputAsYAML(output, toolName);
    }


    /**
     * Indent text by N spaces
     */
    private indent(text: string, spaces: number): string {
        const prefix = ' '.repeat(spaces);
        return text.split('\n').map(line => prefix + line).join('\n');
    }

    /**
     * Merge consecutive messages from the same role
     * 
     * Example:
     * [user: "msg1", user: "msg2"] -> [user: "msg1\n\nmsg2"]
     */
    private mergeConsecutive(messages: ModelMessage[]): ModelMessage[] {
        if (messages.length === 0) return messages;

        const merged: ModelMessage[] = [];
        let current = messages[0];

        for (let i = 1; i < messages.length; i++) {
            const next = messages[i];

            // Same role and both have string content (user or assistant)
            if (
                current && next &&
                current.role === next.role &&
                (current.role === 'user' || current.role === 'assistant' || current.role === 'system') &&
                (next.role === 'user' || next.role === 'assistant' || next.role === 'system') &&
                typeof current.content === 'string' &&
                typeof next.content === 'string'
            ) {
                // Merge content
                current = {
                    role: current.role,
                    content: `${current.content}\n\n---\n\n${next.content}`,
                } as ModelMessage;
            } else {
                // Different role or can't merge - push current and move to next
                merged.push(current!);
                current = next;
            }
        }

        // Push last message
        merged.push(current!);

        return merged;
    }

    /**
     * Get stats about transformation
     */
    getStats(original: ChatMessage[], transformed: ChatMessage[]): {
        originalCount: number;
        transformedCount: number;
        reduction: number;
        toolsExcluded: number;
    } {
        // Count excluded tool calls
        let originalToolCalls = 0;
        let transformedToolCalls = 0;

        for (const msg of original) {
            if (msg.parts) {
                originalToolCalls += msg.parts.filter((p: any) =>
                    p.type?.startsWith('tool-') || p.type === 'tool-call'
                ).length;
            }
        }

        for (const msg of transformed) {
            if (msg.parts) {
                // Count tool-related parts in transformed messages
                transformedToolCalls += msg.parts.filter((p: any) =>
                    p.type?.startsWith('tool-') || p.type === 'tool-call'
                ).length;
            }
        }

        return {
            originalCount: original.length,
            transformedCount: transformed.length,
            reduction: Math.round((1 - transformed.length / original.length) * 100),
            toolsExcluded: originalToolCalls - transformedToolCalls,
        };
    }
}
