import { ChatMessage, ChatTools, CustomUIDataTypes, DBMessage, GeneratedFile } from "@/types/chat";
import { UIMessagePart } from "ai";
import { clsx, type ClassValue } from "clsx"
import { formatISO } from "date-fns";
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function convertToUIMessages(messages: DBMessage[]): ChatMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role as 'user' | 'assistant' | 'system',
    parts: message.parts as UIMessagePart<CustomUIDataTypes, ChatTools>[],
    metadata: {
      createdAt: formatISO(message.createdAt),
    },
    gitCommitSha: message.gitCommitSha,
  }));
}

export function sanitizeText(text: string) {
  return text.replace('<has_function_call>', '');
}

export function getTextFromMessage(message: ChatMessage): string {
  return message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('');
}

export function prepareFixRequest(pendingFixRequest: { errorMessage?: string, errorStack?: string, navigationUrl?: string }) {
  const { errorMessage, errorStack, navigationUrl } = pendingFixRequest;
  const formattedMessage = `The code returns the following error:

\`\`\`
${errorStack || errorMessage}
\`\`\`

Revise the code to fix the error.

I was previewing: ${navigationUrl || '/'}`;

  return formattedMessage;
}

const CONTEXT_LINES_BEFORE = 3;
const CONTEXT_LINES_AFTER = 3;

export interface SourceContextOptions {
  linesBefore?: number;
  linesAfter?: number;
}

/**
 * Extract source context from a file with surrounding lines
 * @param files - Array of generated files
 * @param filePath - Path to the file
 * @param targetLine - The target line number (1-indexed)
 * @param options - Optional configuration for context lines
 * @returns Formatted source context string
 */
export function getSourceContext(
  files: GeneratedFile[],
  filePath: string,
  targetLine: number,
  options: SourceContextOptions = {}
): string {
  const {
    linesBefore = CONTEXT_LINES_BEFORE,
    linesAfter = CONTEXT_LINES_AFTER,
  } = options;

  // Find the file
  const file = files.find((f) => f.path === filePath);
  if (!file || !file.code) {
    return "";
  }

  // Split file content into lines
  const lines = file.code.split("\n");

  // Convert to 0-indexed
  const targetIndex = targetLine - 1;

  // Validate line number
  if (targetIndex < 0 || targetIndex >= lines.length) {
    return "";
  }

  // Calculate range (0-indexed)
  const startLine = Math.max(0, targetIndex - linesBefore);
  const endLine = Math.min(lines.length - 1, targetIndex + linesAfter);

  // Extract lines and build formatted output
  const result: string[] = [];

  for (let i = startLine; i <= endLine; i++) {
    const line = lines[i];
    const isTargetLine = i === targetIndex;

    result.push(line);

    if (isTargetLine) {
      // Add marker line after target element to clearly indicate which line to modify
      const leadingSpaces = line.match(/^(\s*)/)?.[1] || '';
      result.push(leadingSpaces + '^^^ TARGET');
    }
  }

  return result.join("\n");
}

/**
 * Extract simple source context without line numbers (for compact display)
 * @param files - Array of generated files
 * @param filePath - Path to the file
 * @param targetLine - The target line number (1-indexed)
 * @param options - Optional configuration for context lines
 * @returns Raw source context string
 */
export function getSimpleSourceContext(
  files: GeneratedFile[],
  filePath: string,
  targetLine: number,
  options: SourceContextOptions = {}
): string {
  const {
    linesBefore = CONTEXT_LINES_BEFORE,
    linesAfter = CONTEXT_LINES_AFTER,
  } = options;

  const file = files.find((f) => f.path === filePath);
  if (!file || !file.code) {
    return "";
  }

  const lines = file.code.split("\n");
  const targetIndex = targetLine - 1;

  if (targetIndex < 0 || targetIndex >= lines.length) {
    return "";
  }

  const startLine = Math.max(0, targetIndex - linesBefore);
  const endLine = Math.min(lines.length - 1, targetIndex + linesAfter);

  const contextLines = lines.slice(startLine, endLine + 1);
  return contextLines.join("\n");
}

/**
 * Get specific line from file
 * @param files - Array of generated files
 * @param filePath - Path to the file
 * @param lineNumber - The line number (1-indexed)
 * @returns The line content or empty string
 */
export function getLineFromFile(
  files: GeneratedFile[],
  filePath: string,
  lineNumber: number
): string {
  const file = files.find((f) => f.path === filePath);
  if (!file || !file.code) {
    return "";
  }

  const lines = file.code.split("\n");
  const lineIndex = lineNumber - 1;

  if (lineIndex < 0 || lineIndex >= lines.length) {
    return "";
  }

  return lines[lineIndex];
}
