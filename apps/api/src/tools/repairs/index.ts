import { NoSuchToolError } from 'ai';
import { jsonrepair } from 'jsonrepair';
import type { tools } from '..';

type ToolCall = {
    type: 'tool-call';
    toolCallId: string;
    toolName: string;
    input: string;
};

type ToolCallRepairParams = {
    toolCall: ToolCall;
    error: unknown;
};

/**
 * Attempts to parse a value that could be either an array or a JSON string containing an array
 */
const parseArrayField = <T>(value: unknown): T[] | null => {
    if (Array.isArray(value)) {
        return value as T[];
    }
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : null;
        } catch {
            return null;
        }
    }
    return null;
};

/**
 * Repair function for create_multiple_files tool
 * Handles cases where file_paths or codes are passed as strings instead of arrays
 */
function repairCreateMultipleFiles(toolCall: ToolCall): ToolCall | null {
    try {
        // Use jsonrepair to fix malformed JSON (e.g., unescaped newlines in strings)
        const repairedInput = jsonrepair(toolCall.input);
        const parsedInput = JSON.parse(repairedInput) as {
            file_paths: string | string[];
            codes: string | string[];
        };
        const filePaths = parseArrayField<string>(parsedInput.file_paths);
        const codes = parseArrayField<string>(parsedInput.codes);

        if (!filePaths || !codes) {
            return null;
        }
        // Optional: validate array lengths match
        if (filePaths.length !== codes.length) {
            console.warn('Mismatch between file_paths and codes array lengths');
            return null;
        }

        return {
            ...toolCall,
            input: JSON.stringify({ file_paths: filePaths, codes }),
        };
    } catch (error) {
        console.error('Error parsing create_multiple_files tool input:', error);
        return null;
    }
}

/**
 * Repair function for ask_environmental_variables tool
 * Handles cases where variable_names is passed as a string instead of an array
 */
function repairAskEnvironmentVariables(toolCall: ToolCall): ToolCall | null {
    try {
        // Use jsonrepair to fix malformed JSON (e.g., unescaped newlines in strings)
        const repairedInput = jsonrepair(toolCall.input);
        const parsedInput = JSON.parse(repairedInput) as {
            variable_names: string | string[];
        };
        const variableNames = parseArrayField<string>(parsedInput.variable_names);

        if (!variableNames) {
            return null;
        }

        return {
            ...toolCall,
            input: JSON.stringify({ variable_names: variableNames }),
        };
    } catch (error) {
        console.error('Error parsing ask_environmental_variables tool input:', error);
        return null;
    }
}

/**
 * Tool repair functions mapped by tool name
 */
export const toolRepairs: Partial<Record<keyof typeof tools, (toolCall: ToolCall) => ToolCall | null>> = {
    create_multiple_files: repairCreateMultipleFiles,
    ask_environmental_variables: repairAskEnvironmentVariables,
};

/**
 * Main repair function to be used with experimental_repairToolCall
 */
export const repairToolCall = async ({ error, toolCall }: ToolCallRepairParams): Promise<ToolCall | null> => {
    if (NoSuchToolError.isInstance(error)) {
        return null; // do not attempt to fix invalid tool names
    }

    const repairFn = toolRepairs[toolCall.toolName as keyof typeof tools];
    if (repairFn) {
        return repairFn(toolCall);
    }

    return null;
};
