/**
 * Sandbox - Main orchestration class for sandbox operations
 * Combines factory, lifecycle, file operations, git, and command execution
 */

import type { Sandbox as DaytonaSandbox } from "@daytonaio/sdk";
import type { SandboxProvider, CommandExecutionResult, SessionInfo } from "./index";
import type { FileUpload, SandboxMetadata } from "./index";
import type { Project } from "@/lib/schema";
import { ADMIN_GITHUB_CONFIG } from "@/features/github/config/admin.config";
import { CredentialProviderService } from "@/features/github";
import { RelaceService } from "@/features/relace";
import { updateProjectAction } from "@/features/project";
import { DaytonaProvider } from "./providers/daytona";
import {
    isBinaryFile,
    getMimeType,
    IGNORED_PATTERNS,
    IGNORED_FILES,
    PROVIDER_IMAGES,
    DEFAULT_PORTS
} from "./index";

// ============================================================================
// Types
// ============================================================================

type ProjectType = 'web' | 'mobile';

// ============================================================================
// Result Types
// ============================================================================

export interface SandboxCreateResult {
    sandboxId: string;
    sandboxUrl: string;
    runCommandId?: string;
    workspace?: DaytonaSandbox;
    rootDir?: string;
}

export interface SandboxGetResult {
    sandboxId: string;
    sandboxUrl: string;
    runCommandId?: string;
    workspace?: DaytonaSandbox;
    rootDir?: string;
}

// ============================================================================
// Sandbox Class
// ============================================================================

export class Sandbox {
    // Static cache for initialized sandboxes
    private static cache = new Map<string, Sandbox>();

    // Instance properties
    private provider: SandboxProvider;
    public sandboxId?: string;
    public workspace: DaytonaSandbox | null = null;
    public rootDir: string | null = null;
    public sandboxUrl: string | null = null;
    private projectType: ProjectType;

    constructor(provider: SandboxProvider, sandboxId: string, projectType: ProjectType = 'web') {
        this.provider = provider;
        this.sandboxId = sandboxId;
        this.projectType = projectType;
    }

    // ============================================================================
    // Static Factory Methods
    // ============================================================================

    /**
     * Get a sandbox instance with the appropriate provider
     * Automatically initializes the sandbox if it exists (has sandboxId)
     * If no sandboxId is provided, creates a new sandbox automatically
     *
     * Priority for sandboxId:
     * 1. metadata.sandboxId (if provided)
     * 2. metadata.projectData.sandboxId (fallback)
     * 3. Create new sandbox (if neither exists)
     */
    static async getInstance(metadata: SandboxMetadata): Promise<Sandbox> {
        const { projectData, isCreateNew } = metadata;
        // Use provided sandboxId or fall back to projectData.sandboxId
        const sandboxId = metadata.sandboxId ?? projectData.sandboxId ?? undefined;
        const projectType = projectData.projectType === 'mobile' ? 'mobile' : 'web';

        // Check cache first (only if we have a valid sandboxId)
        if (sandboxId && this.cache.has(sandboxId)) {
            return this.cache.get(sandboxId)!;
        }

        // Create the providen r
        const provider = this.createProvider(projectType);

        // If no sandboxId, create a new sandbox
        if (!sandboxId && isCreateNew) {
            console.log(`🆕 No sandboxId provided, creating new sandbox...`);
            const sandbox = new Sandbox(provider, '', projectType);
            const sandboxInfo = await sandbox.create();

            // Update sandbox instance with new ID
            sandbox.sandboxId = sandboxInfo.sandboxId;

            // Cache the new sandbox
            if (sandboxInfo.sandboxId) {
                this.cache.set(sandboxInfo.sandboxId, sandbox);
            }

            return sandbox;
        }
        if (!sandboxId) {
            throw new Error('No sandboxId provided');
        }

        // Create sandbox instance with existing ID
        const sandbox = new Sandbox(provider, sandboxId, projectType);

        // Try to initialize the existing sandbox
        try {
            await sandbox.get();
            // Cache the initialized sandbox
            this.cache.set(sandboxId, sandbox);
        } catch {
            console.error(`Sandbox ${sandboxId} not found or inaccessible`);
        }

        return sandbox;
    }

    /**
     * Get sandbox instance with automatic recreation if not found
     * This is the main function to use across all APIs
     */
    static async getOrRecreate(
        projectData: Project,
        forceRecreate: boolean = false
    ): Promise<Sandbox> {
        // No existing sandbox - create a new one
        if (!projectData.sandboxId) {
            console.log(`🆕 No sandboxId for project ${projectData.id}, creating new sandbox...`);
            return await this.recreateSandbox(projectData);
        }

        try {
            // Try to get existing sandbox
            const sandbox = await this.getInstance({ sandboxId: projectData.sandboxId, projectData });

            // Check if sandbox is actually accessible
            if (!forceRecreate && sandbox.workspace) {
                console.log(`✓ Sandbox ${projectData.sandboxId} retrieved successfully`);
                return sandbox;
            }

            // Sandbox not accessible or force recreate requested
            console.log(`⚠️  Sandbox ${projectData.sandboxId} not accessible, recreating...`);
            return await this.recreateSandbox(projectData);

        } catch (error) {
            // Any error in getting sandbox - recreate it
            console.error(`❌ Error getting sandbox ${projectData.sandboxId}:`, error);
            console.log("🔄 Attempting to recreate sandbox from backup...");
            return await this.recreateSandbox(projectData);
        }
    }

    /**
     * Recreate a sandbox from Relace with all files and git history
     * Used when existing sandbox is inaccessible
     *
     * Flow:
     * 1. Create new sandbox with Docker image (has pre-installed node_modules)
     * 2. Move node_modules to temp location
     * 3. Clone from Relace repo URL
     * 4. Restore node_modules
     * 5. Add GitHub remote if user connected
     * 6. Start application
     */
    private static async recreateSandbox(projectData: Project): Promise<Sandbox> {

        // Create new sandbox
        const projectType = projectData.projectType === 'mobile' ? 'mobile' : 'web';
        const provider = this.createProvider(projectType);
        const sandbox = new Sandbox(provider, '', projectType);
        const sandboxInfo = await sandbox.create();

        // Update project with new sandboxId
        if (sandboxInfo.sandboxId) {
            await updateProjectAction(projectData.id, projectData.userId, {
                sandboxId: sandboxInfo.sandboxId,
                previewUrl: sandboxInfo.sandboxUrl
            });
            this.cache.set(sandboxInfo.sandboxId, sandbox);
        }

        let relaceRepoId = projectData.relaceRepoId || "";
        if (!projectData.relaceRepoId) {
            const relaceRepoInfo = await RelaceService.createRepo();
            await updateProjectAction(projectData.id, projectData.userId, {
                relaceRepoId: relaceRepoInfo.repoId
            });
            relaceRepoId = relaceRepoInfo.repoId;
        }

        const rootDir = await sandbox.getRootDir();
        const relaceCloneUrl = RelaceService.getCloneUrl(relaceRepoId);

        console.log("[Sandbox] Preserving node_modules...");
        // Preserve node_modules (Docker image has pre-installed deps)
        await sandbox.executeCommand("main",
            `mv ${rootDir}/node_modules /tmp/node_modules_backup 2>/dev/null || true`
        );

        console.log("[Sandbox] Cloning from Relace...");
        // Clear directory and clone from Relace
        await sandbox.executeCommand("main", `cd ${rootDir} && rm -rf * .* 2>/dev/null || true`);
        await sandbox.cloneRepository(relaceCloneUrl, "main");

        console.log("[Sandbox] Restoring node_modules...");
        // Restore node_modules
        await sandbox.executeCommand("main",
            `mv /tmp/node_modules_backup ${rootDir}/node_modules 2>/dev/null || true`
        );

        // Add GitHub remote if user has connected
        if (projectData.gitRepositoryUrl) {
            console.log("[Sandbox] Adding GitHub remote...");
            try {
                const creds = await CredentialProviderService.getGitCredentials(projectData.userId, "user");
                const githubUrl = projectData.gitRepositoryUrl.replace(
                    'https://',
                    `https://${creds.username}:${creds.token}@`
                );
                await sandbox.gitAddRemote(githubUrl, false)
            } catch (error) {
                console.error("[Sandbox] Failed to add GitHub remote:", error);
            }
        }
        console.time("install dependecy...")
        await sandbox.executeCommand("main", `cd ${rootDir} && npm i`);
        console.timeEnd("install dependecy...")

        await sandbox.startApplication();

        console.log("[Sandbox] Recreation complete!");
        return sandbox;
    }

    /**
     * Create provider instance based on project type
     */
    static createProvider(projectType: ProjectType): SandboxProvider {
        const image = PROVIDER_IMAGES[projectType];
        return new DaytonaProvider(image, 20);
    }

    /**
     * Invalidate a sandbox from the cache
     */
    static invalidateCache(sandboxId: string): boolean {
        return this.cache.delete(sandboxId);
    }

    /**
     * Clear the entire sandbox cache
     */
    static clearCache(): void {
        this.cache.clear();
    }

    /**
     * Get cache statistics
     */
    static getCacheStats(): { size: number; keys: string[] } {
        return {
            size: this.cache.size,
            keys: Array.from(this.cache.keys()),
        };
    }

    // ============================================================================
    // Lifecycle Operations
    // ============================================================================

    async create(): Promise<SandboxCreateResult> {
        const result = await this.provider.create();
        this.sandboxId = result.sandboxId;
        this.workspace = result.workspaceInfo;
        this.rootDir = await this.provider.getRootDir();

        // Get preview URL with default port based on project type
        const previewUrl = await this.getPreviewUrl(DEFAULT_PORTS[this.projectType]);
        this.sandboxUrl = previewUrl;

        return {
            sandboxId: result.sandboxId,
            sandboxUrl: previewUrl,
            workspace: result.workspaceInfo,
            rootDir: this.rootDir,
        };
    }

    async get(): Promise<SandboxGetResult> {
        if (!this.sandboxId) {
            throw new Error("Cannot get sandbox: sandboxId is not set. Call create() first.");
        }
        const result = await this.provider.get(this.sandboxId);
        this.workspace = result.workspaceInfo;
        this.rootDir = await this.provider.getRootDir();

        // Get preview URL with default port based on project type
        const previewUrl = await this.getPreviewUrl(DEFAULT_PORTS[this.projectType]);
        this.sandboxUrl = previewUrl;

        return {
            sandboxId: result.sandboxId,
            sandboxUrl: previewUrl,
            workspace: result.workspaceInfo,
            rootDir: this.rootDir,
        };
    }

    async delete(): Promise<boolean> {
        await this.provider.delete();
        return true;
    }

    // ============================================================================
    // File Operations
    // ============================================================================

    async uploadFile(filePath: string, content: string): Promise<boolean> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.writeFile(`${rootDir}/${filePath}`, content);
        return true;
    }

    async writeFileBinary(filePath: string, buffer: Buffer): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.writeFileBinary(`${rootDir}/${filePath}`, buffer);
    }

    async uploadFiles(files: FileUpload[]): Promise<boolean> {
        console.log(`Uploading ${files.length} files`);
        const rootDir = await this.provider.getRootDir();

        const results = await Promise.all(
            files.map(async (file) => {
                try {
                    const filePathWithDir = `${rootDir}/${file.path}`;

                    // Handle binary files (base64 encoded)
                    if (file.encoding === 'base64') {
                        const buffer = Buffer.from(file.code, 'base64');
                        await this.provider.writeFileBinary(filePathWithDir, buffer);
                        console.log(`Uploaded binary file: ${file.path} (${file.mimeType || 'unknown type'})`);
                    } else {
                        await this.provider.writeFile(filePathWithDir, file.code);
                        console.log(`Uploaded file: ${file.path}`);
                    }

                    return true;
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error(`Failed to upload ${file.path}`, message);
                    return false;
                }
            })
        );

        const failedCount = results.filter((r) => r === false).length;

        if (failedCount > 0) {
            console.log(`${failedCount} files failed to upload`);
            return false;
        }

        console.log(`Successfully uploaded ${files.length} files`);
        return true;
    }

    async readFile(filePath: string): Promise<string> {
        return await this.provider.readFile(filePath);
    }

    async deleteFile(filePath: string): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.deleteFile(`${rootDir}/${filePath}`);
    }

    async removeFiles(files: { path: string }[]): Promise<{ success: number; failed: number }> {
        const rootDir = await this.provider.getRootDir();

        const results = await Promise.all(
            files.map(async (file) => {
                try {
                    await this.provider.deleteFile(`${rootDir}/${file.path}`);
                    console.log(`Deleted file: ${file.path}`);
                    return true;
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error(`Failed to delete ${file.path}`, message);
                    return false;
                }
            })
        );

        const failedCount = results.filter((r) => r === false).length;
        const successCount = results.filter((r) => r === true).length;

        if (failedCount > 0) {
            console.log(`${failedCount} files failed to delete`);
        }

        console.log(`Successfully removed ${successCount} files`);
        return { success: successCount, failed: failedCount };
    }

    async readAllFiles(directoryPath: string = "", withGitHistory: boolean = false): Promise<FileUpload[]> {
        const rootDir = await this.provider.getRootDir();

        const isIgnored = (path: string) => {
            const pathSegments = path.split('/').filter(Boolean);
            const hasIgnoredDir = pathSegments.some(segment =>
                IGNORED_PATTERNS.includes(segment) ||
                (!withGitHistory && segment === '.git')
            );
            const filename = pathSegments[pathSegments.length - 1] ?? '';
            const isIgnoredFile = IGNORED_FILES.includes(filename);
            return hasIgnoredDir || isIgnoredFile;
        };

        const getAllFiles = async (dir: string): Promise<string[]> => {
            const files: string[] = [];
            const visited = new Set<string>();

            const processDirectory = async (currentDir: string): Promise<void> => {
                if (visited.has(currentDir) || isIgnored(currentDir)) {
                    return;
                }
                visited.add(currentDir);

                try {
                    const list = await this.provider.listFiles(currentDir);
                    const subDirs: string[] = [];
                    const filePaths: string[] = [];

                    for (const file of list) {
                        const fullPath = `${currentDir}/${file.name}`.replace(/\/\/+/g, '/');

                        if (isIgnored(fullPath)) {
                            continue;
                        }

                        if (file.isDir) {
                            subDirs.push(fullPath);
                        } else {
                            filePaths.push(fullPath);
                        }
                    }

                    if (subDirs.length > 0) {
                        const subDirResults = await Promise.allSettled(
                            subDirs.map(subDir => processDirectory(subDir))
                        );
                        subDirResults.forEach((result, index) => {
                            if (result.status === 'rejected') {
                                console.error(`Failed to process directory ${subDirs[index]}:`, result.reason);
                            }
                        });
                    }

                    files.push(...filePaths);
                } catch (err) {
                    const message = err instanceof Error ? err.message : String(err);
                    console.error(`Could not list files in ${currentDir}`, message);
                }
            };

            await processDirectory(dir);
            return files;
        };

        const startPath = directoryPath ? `${rootDir}/${directoryPath}` : rootDir;
        const allFiles = await getAllFiles(startPath);

        const BATCH_SIZE = 50;
        const fileUploads: FileUpload[] = [];

        const readFile = async (filePath: string): Promise<FileUpload | null> => {
            try {
                const relativePath = filePath.replace(`${rootDir}/`, "");

                if (isBinaryFile(relativePath)) {
                    const buffer = await this.provider.readFileBinary(filePath);
                    const base64Content = buffer.toString('base64');
                    const mimeType = getMimeType(relativePath);

                    return {
                        path: relativePath,
                        code: base64Content,
                        encoding: 'base64',
                        mimeType: mimeType
                    };
                } else {
                    const content = await this.provider.readFile(filePath);
                    return {
                        path: relativePath,
                        code: content,
                        encoding: 'text'
                    };
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                console.error(`Failed to read file ${filePath}`, errorMessage);
                try {
                    const relativePath = filePath.replace(`${rootDir}/`, "");
                    const buffer = await this.provider.readFileBinary(filePath);
                    const base64Content = buffer.toString('base64');
                    const mimeType = getMimeType(relativePath);

                    return {
                        path: relativePath,
                        code: base64Content,
                        encoding: 'base64',
                        mimeType: mimeType || 'application/octet-stream'
                    };
                } catch (binaryError) {
                    const binaryMessage = binaryError instanceof Error ? binaryError.message : String(binaryError);
                    console.error(`Failed to read file as binary ${filePath}`, binaryMessage);
                    return null;
                }
            }
        };

        for (let i = 0; i < allFiles.length; i += BATCH_SIZE) {
            const batch = allFiles.slice(i, i + BATCH_SIZE);
            const batchResults = await Promise.allSettled(
                batch.map(filePath => readFile(filePath))
            );

            batchResults.forEach((result) => {
                if (result.status === 'fulfilled' && result.value !== null) {
                    fileUploads.push(result.value);
                }
            });
        }

        return fileUploads;
    }

    async listFiles(directoryPath: string = "", recursive: boolean = false): Promise<{ name: string; isDir: boolean }[]> {
        const rootDir = await this.provider.getRootDir();
        const targetPath = directoryPath ? `${rootDir}/${directoryPath}` : rootDir;
        const files = recursive ? await this.provider.listRecursiveFiles(targetPath) : await this.provider.listFiles(targetPath);

        const isIgnored = (name: string) => {
            return IGNORED_PATTERNS.includes(name) ||
                IGNORED_FILES.includes(name) ||
                name === '.git';
        };

        return files.filter(file => !isIgnored(file.name));
    }

    async searchFiles(globPattern: string, basePath: string = ""): Promise<string[]> {
        return await this.provider.searchFiles(globPattern, basePath);
    }

    // ============================================================================
    // Git Operations
    // ============================================================================

    async gitInit(): Promise<string> {
        const rootDir = await this.provider.getRootDir();

        await this.provider.gitInit(rootDir);
        await this.provider.gitAdd(rootDir, ["."]);
        const commitSha = await this.gitCommit("Initial commit");

        console.log("Git initialized and initial commit completed", { commitSha });
        return commitSha;
    }

    async gitCommit(message: string): Promise<string> {
        const rootDir = await this.provider.getRootDir();
        return await this.provider.gitCommit(
            rootDir,
            message,
            ADMIN_GITHUB_CONFIG.username,
            ADMIN_GITHUB_CONFIG.email
        );
    }

    async cloneRepository(repoUrl: string, branch?: string): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.gitClone(repoUrl, rootDir, branch || "main");
    }

    async gitPushRelace(): Promise<boolean> {
        const rootDir = await this.provider.getRootDir();
        try {
            await this.provider.gitPushRelace(rootDir);
            return true;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error("Failed to push to relace", message);
            return false;
        }
    }

    async gitPushGithub(): Promise<boolean> {
        const rootDir = await this.provider.getRootDir();
        try {
            await this.provider.gitPushGithub(rootDir);
            return true;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error("Failed to push to github", message);
            return false;
        }
    }

    async gitPull(username: string, token: string): Promise<boolean> {
        const rootDir = await this.provider.getRootDir();
        try {
            await this.provider.gitPull(rootDir, username, token);
            return true;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error("Failed to pull from remote", message);
            return false;
        }
    }

    async gitAddRemote(remoteUrl: string, isOrigin: boolean = true): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.gitAddRemote(rootDir, remoteUrl, isOrigin);
    }

    async gitRemoveRemote(): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.gitRemoveRemote(rootDir);
    }

    async gitStatus(): Promise<string> {
        const rootDir = await this.provider.getRootDir();
        return await this.provider.gitStatus(rootDir);
    }

    async gitResetChanges(): Promise<void> {
        const rootDir = await this.provider.getRootDir();
        await this.provider.gitResetChanges(rootDir);
    }
    // ============================================================================
    // Session & Command Operations
    // ============================================================================

    async executeCommand(
        sessionName: string,
        command: string,
        options?: { async?: boolean; timeout?: number }
    ): Promise<CommandExecutionResult> {
        await this.provider.ensureSession(sessionName);
        return await this.provider.runCommand(command, options);
    }

    async npmInstall(command: string, async?: boolean): Promise<CommandExecutionResult> {
        const rootDir = await this.provider.getRootDir();

        console.log("================================================");
        console.log("Executing npm install command", { command, rootDir });
        console.log("================================================");

        const result = await this.provider.runCommand(
            `cd ${rootDir} && ${command}`,
            { async: async ?? true, sessionName: "install" }
        );

        return result;
    }

    async getTerminalLogs(commandId: string): Promise<string> {
        return await this.provider.getTerminalLogs(commandId);
    }

    async listSessions(): Promise<SessionInfo[]> {
        return await this.provider.listSessions();
    }

    async deleteSession(sessionName: string): Promise<void> {
        await this.provider.deleteSession(sessionName);
    }

    async deleteAllSessions(): Promise<void> {
        await this.provider.deleteAllSessions();
    }

    async grepSearch(
        searchTerm: string,
        fileGlob: string = "**/*.ts*",
        caseInsensitive: boolean = false
    ): Promise<CommandExecutionResult> {
        const rootDir = await this.provider.getRootDir();
        const caseFlag = caseInsensitive ? "-i" : "";
        return await this.provider.runCommand(
            `cd ${rootDir} && grep -r ${caseFlag} "${searchTerm}" ${fileGlob}`
        );
    }

    // ============================================================================
    // Preview Operations
    // ============================================================================

    async startApplication(restart?: boolean): Promise<CommandExecutionResult> {
        return await this.provider.startApplication(restart);
    }

    /**
     * Get preview URL for a specific port
     * Default port based on project type: web=3000, mobile=8081
     */
    async getPreviewUrl(port?: number): Promise<string> {
        const targetPort = port ?? DEFAULT_PORTS[this.projectType];
        return await this.provider.getPreviewUrl(targetPort);
    }

    // ============================================================================
    // Helper Methods
    // ============================================================================

    async getRootDir(): Promise<string> {
        return await this.provider.getRootDir();
    }

    getWorkspace(): DaytonaSandbox | null {
        return this.workspace;
    }
}
