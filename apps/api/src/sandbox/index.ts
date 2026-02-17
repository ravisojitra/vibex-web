/**
 * Sandbox Module
 * Main entry point for sandbox system
 */

import type { Project } from "@/lib/schema";
import type { Sandbox as SandboxClass } from "@daytonaio/sdk";

/** Directories to ignore when listing/reading files */
export const IGNORED_PATTERNS = [
    "node_modules",
    ".next",
    ".cache",
    ".daytona",
    ".npm",
    ".git",
    "dist",
    "build",
    ".turbo",
    ".expo",
];

/** Specific files to ignore */
export const IGNORED_FILES = [
    "package-lock.json",
    "bun.lockb",
    "eslint.config.mjs",
    ".ash_history"
];

/** Provider image configuration by project type */
export const PROVIDER_IMAGES: Record<'web' | 'mobile', string> = {
    web: "niraliaandani/nextjs-ui-repo:0.0.17",
    mobile: "niraliaandani/expo-ui-repo:0.0.14",
};

/** Default ports by project type */
export const DEFAULT_PORTS: Record<'web' | 'mobile', number> = {
    web: 3000,
    mobile: 8081,
};

// ============================================================================
// Main Sandbox Class
// ============================================================================

export { Sandbox, type SandboxCreateResult, type SandboxGetResult } from "./Sandbox";

// ============================================================================
// Provider Interface
// ============================================================================

export interface SandboxProvider {
    // Lifecycle Operations
    create(): Promise<{ sandboxId: string; workspaceInfo: SandboxClass }>;
    get(sandboxId: string): Promise<{ sandboxId: string; workspaceInfo: SandboxClass }>;
    delete(): Promise<void>;

    // File Operations
    writeFile(path: string, content: string): Promise<void>;
    writeFileBinary(path: string, buffer: Buffer): Promise<void>;
    readFile(path: string): Promise<string>;
    readFileBinary(path: string): Promise<Buffer>;
    deleteFile(path: string): Promise<void>;
    listFiles(path: string): Promise<{ name: string; isDir: boolean }[]>;
    listRecursiveFiles(path: string): Promise<{ name: string; isDir: boolean }[]>;
    searchFiles(pattern: string, basePath: string): Promise<string[]>;

    // Process Operations
    runCommand(command: string, options?: { async?: boolean; timeout?: number, sessionName?: string }): Promise<CommandExecutionResult>;
    ensureSession(sessionName: string): Promise<boolean>;
    getTerminalLogs(commandId: string): Promise<string>;
    listSessions(): Promise<SessionInfo[]>;
    deleteSession(sessionName: string): Promise<void>;
    deleteAllSessions(): Promise<void>;

    // Git Operations
    gitInit(path: string): Promise<void>;
    gitCommit(path: string, message: string, author: string, email: string): Promise<string>;
    gitClone(url: string, path: string, branch?: string): Promise<void>;
    gitPushRelace(path: string): Promise<void>;
    gitPushGithub(path: string, branch?: string): Promise<void>;
    gitPull(path: string, username: string, token: string): Promise<void>;
    gitAddRemote(path: string, remoteUrl: string, isOrigin?: boolean): Promise<void>;
    gitRemoveRemote(path: string): Promise<void>;
    gitStatus(path: string): Promise<string>;
    gitAdd(path: string, files: string[]): Promise<void>;
    gitResetChanges(path: string): Promise<void>;

    // Preview & URLs
    startApplication(restart?: boolean): Promise<CommandExecutionResult>;
    getPreviewUrl(port: number): Promise<string>;

    // Helper Methods
    getRootDir(): Promise<string>;
}

// ============================================================================
// Types
// ============================================================================

export interface SandboxMetadata {
    sandboxId?: string;
    projectData: Project;
    isCreateNew?: boolean
}

export interface SandboxResources {
    cpu: number;
    memory: number;
    disk: number;
    gpu?: number;
}

export interface SandboxConfig {
    resources: SandboxResources;
    image: {
        [key: string]: string;
    };
    autoStopInterval: number;
    sessionNames: {
        main: string;
        install: string;
        tunnel: string;
        [key: string]: string;
    };
    maxRetries: number;
    tunnelCheckTimeout: number;
}

export interface FileUpload {
    path: string;
    code: string;
    encoding?: 'text' | 'base64';
    mimeType?: string;
}

export interface FileOperation {
    path: string;
}

export interface SessionInfo {
    sessionId: string;
    name: string;
    status?: string;
}

export interface CommandExecutionOptions {
    async?: boolean;
    timeout?: number;
}

export interface CommandExecutionResult {
    cmdId?: string;
    stdout?: string;
    stderr?: string;
    exitCode?: number;
}

export interface SandboxInfo {
    workspace: SandboxClass;
    sandboxId: string;
    sandboxUrl: string;
    runCommandId?: string;
    rootDir?: string;
}

export interface SandboxCreationOptions {
    projectData: Project;
    projectId: string;
    isRestart?: boolean;
}

export interface SandboxInstance {
    id: string;
    state?: string;
    instance?: {
        state?: string;
        [key: string]: unknown;
    };
    [key: string]: unknown;
}

// ============================================================================
// Logger Types
// ============================================================================

export enum LogLevel {
    DEBUG = "DEBUG",
    INFO = "INFO",
    WARN = "WARN",
    ERROR = "ERROR",
}

export interface LogContext {
    [key: string]: unknown;
}

export interface LogEntry {
    level: LogLevel;
    message: string;
    context?: LogContext;
}

// ============================================================================
// Provider Enum (for configuration)
// ============================================================================

export enum SandboxProviderEnum {
    DAYTONA = "daytona",
}

// ============================================================================
// Error Types
// ============================================================================

export class SandboxError extends Error {
    constructor(
        message: string,
        public code: string,
        public context?: Record<string, unknown>
    ) {
        super(message);
        this.name = "SandboxError";
    }
}

export class SessionError extends SandboxError {
    constructor(message: string, context?: Record<string, unknown>) {
        super(message, "SESSION_ERROR", context);
        this.name = "SessionError";
    }
}

export class FileOperationError extends SandboxError {
    constructor(message: string, context?: Record<string, unknown>) {
        super(message, "FILE_OPERATION_ERROR", context);
        this.name = "FileOperationError";
    }
}

// ============================================================================
// Binary File Utils
// ============================================================================

const BINARY_EXTENSIONS = new Set([
    // Images
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.ico', '.bmp', '.tiff', '.avif',
    // Fonts
    '.ttf', '.otf', '.woff', '.woff2', '.eot',
    // Audio
    '.mp3', '.wav', '.ogg', '.m4a', '.aac',
    // Video
    '.mp4', '.webm', '.mov', '.avi', '.mkv',
    // Archives
    '.zip', '.tar', '.gz', '.rar', '.7z',
    // Documents
    '.pdf', '.doc', '.docx', '.xls', '.xlsx',
    // Other
    '.exe', '.dll', '.so', '.dylib', '.bin'
]);

const MIME_TYPES: Record<string, string> = {
    // Images
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.bmp': 'image/bmp',
    '.tiff': 'image/tiff',
    '.avif': 'image/avif',
    // Fonts
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.eot': 'application/vnd.ms-fontobject',
    // Audio
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    // Video
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.mkv': 'video/x-matroska',
    // Archives
    '.zip': 'application/zip',
    '.tar': 'application/x-tar',
    '.gz': 'application/gzip',
    '.rar': 'application/x-rar-compressed',
    '.7z': 'application/x-7z-compressed',
    // Documents
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    // Other
    '.exe': 'application/x-msdownload',
    '.dll': 'application/x-msdownload',
    '.so': 'application/x-sharedlib',
    '.dylib': 'application/x-mach-binary',
    '.bin': 'application/octet-stream'
};

function getFileExtension(filePath: string): string {
    const lastDot = filePath.lastIndexOf('.');
    if (lastDot === -1 || lastDot === filePath.length - 1) {
        return '';
    }
    return filePath.substring(lastDot);
}

export function isBinaryFile(filePath: string): boolean {
    const ext = getFileExtension(filePath).toLowerCase();
    return BINARY_EXTENSIONS.has(ext);
}

export function getMimeType(filePath: string): string | undefined {
    const ext = getFileExtension(filePath).toLowerCase();
    return MIME_TYPES[ext];
}

// ============================================================================
// Factory Functions
// ============================================================================

import { Sandbox } from "./Sandbox";

/**
 * Primary API: Get or recreate a sandbox for a project
 * Use this for most sandbox operations
 */
export const getOrRecreateSandbox = Sandbox.getOrRecreate.bind(Sandbox);

/**
 * Get a sandbox instance directly (for cases where you have sandboxId)
 * Prefer getOrRecreateSandbox for most use cases
 */
export const SandboxFactory = {
    getInstance: Sandbox.getInstance.bind(Sandbox),
};

/**
 * Cache management utilities
 */
export const invalidateSandboxCache = Sandbox.invalidateCache.bind(Sandbox);
export const clearSandboxCache = Sandbox.clearCache.bind(Sandbox);
export const getSandboxCacheStats = Sandbox.getCacheStats.bind(Sandbox);
