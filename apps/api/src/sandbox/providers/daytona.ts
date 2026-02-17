/**
 * Daytona Provider Implementation
 * Thin wrapper around Daytona SDK implementing SandboxProvider interface
 */

import { Daytona, Sandbox } from "@daytonaio/sdk";
import type { SandboxProvider, CommandExecutionResult, SessionInfo } from "../index";
import { SandboxError, SessionError, FileOperationError, IGNORED_PATTERNS } from "../index";
import { RelaceService } from "@/features/relace";

export class DaytonaProvider implements SandboxProvider {
    private daytona: Daytona;
    private workspace: Sandbox | null = null;
    private rootDir: string | null = null;
    private image: string;
    private autoStopInterval: number;

    constructor(image: string, autoStopInterval: number = 20) {
        this.daytona = new Daytona();
        this.image = image;
        this.autoStopInterval = autoStopInterval;
    }

    // ============================================================================
    // Lifecycle Operations
    // ============================================================================

    async create(): Promise<{ sandboxId: string; workspaceInfo: Sandbox }> {
        try {

            this.workspace = await this.daytona.create({
                snapshot: this.image,
                autoStopInterval: this.autoStopInterval,
                public: true,
                language: "typescript",
            });

            this.rootDir = await this.workspace.getUserHomeDir() || "/home/daytona";

            Promise.all([
                this.workspace.process.createSession("main"),
                this.workspace.process.createSession("command-execution")
            ]).then(() => console.log("Sessions created successfully")).catch(() => console.error("Failed to create sessions"));

            return {
                sandboxId: this.workspace.id,
                workspaceInfo: this.workspace
            };
        } catch (error) {
            console.error("Failed to create Daytona sandbox", error);
            throw new SandboxError("Failed to create sandbox", "CREATION_ERROR", { error });
        }
    }

    async get(sandboxId: string): Promise<{ sandboxId: string; workspaceInfo: Sandbox }> {
        try {
            this.workspace = await this.daytona.get(sandboxId);

            const state = this.workspace?.state || "";
            console.log("Current sandbox state", { state, sandboxId });

            // Start if stopped
            if (["stopping", "stopped"].includes(state)) {
                await this.workspace.start();
                await this.startApplication(true);
                console.log("Workspace started successfully", { sandboxId });
            }

            // Ensure rootDir is set
            if (!this.rootDir) {
                this.rootDir = await this.workspace.getUserHomeDir() || "/home/daytona";
            }

            return {
                sandboxId: this.workspace.id,
                workspaceInfo: this.workspace
            };
        } catch (error) {
            console.error("Failed to get Daytona sandbox", error);
            throw new SandboxError("Failed to get sandbox", "GET_ERROR", { sandboxId, error });
        }
    }

    async delete(): Promise<void> {
        try {
            if (!this.workspace) {
                return;
            }

            await this.daytona.delete(this.workspace);
            this.workspace = null;
            this.rootDir = null;

            console.log("Sandbox deleted successfully");
        } catch (error) {
            console.error("Error deleting sandbox", error);
            throw new SandboxError("Failed to delete sandbox", "DELETE_ERROR", { error });
        }
    }

    // ============================================================================
    // File Operations
    // ============================================================================

    async writeFile(path: string, content: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.fs.uploadFile(Buffer.from(content, 'utf-8'), path);
            console.log(`Uploaded file: ${path}`);
        } catch (error) {
            console.error(`Failed to upload file ${path}`, error);
            throw new FileOperationError(`Failed to upload file ${path}`, { path, error });
        }
    }

    async writeFileBinary(path: string, buffer: Buffer): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.fs.uploadFile(buffer, path);
            console.log(`Uploaded binary file: ${path}`);
        } catch (error) {
            console.error(`Failed to upload binary file ${path}`, error);
            throw new FileOperationError(`Failed to upload binary file ${path}`, { path, error });
        }
    }

    async readFile(path: string): Promise<string> {
        this.ensureWorkspace();
        try {
            const file = await this.workspace!.fs.downloadFile(path);
            return file.toString();
        } catch (error) {
            console.error(`Failed to read file ${path}`, error);
            throw new FileOperationError(`Failed to read file ${path}`, { path, error });
        }
    }

    /**
     * Read a file as Buffer (for binary files)
     */
    async readFileBinary(path: string): Promise<Buffer> {
        this.ensureWorkspace();
        try {
            const file = await this.workspace!.fs.downloadFile(path);
            return Buffer.from(file);
        } catch (error) {
            console.error(`Failed to read binary file ${path}`, error);
            throw new FileOperationError(`Failed to read binary file ${path}`, { path, error });
        }
    }

    async deleteFile(path: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.fs.deleteFile(path);
            console.log(`Deleted file: ${path}`);
        } catch (error) {
            console.error(`Failed to delete file ${path}`, error);
            throw new FileOperationError(`Failed to delete file ${path}`, { path, error });
        }
    }

    async listFiles(path: string): Promise<{ name: string; isDir: boolean }[]> {
        this.ensureWorkspace();
        try {
            const list = await this.workspace!.fs.listFiles(path);
            return list.map(l => ({
                name: l.name,
                isDir: l.isDir,
            }));
        } catch (error) {
            console.error(`Failed to list files in ${path}`, error);
            throw new FileOperationError(`Failed to list files in ${path}`, { path, error });
        }
    }

    async listRecursiveFiles(path: string): Promise<{ name: string; isDir: boolean }[]> {
        this.ensureWorkspace();
        try {
            const list = await this.workspace!.fs.listFiles(path);
            const allFiles: { name: string; isDir: boolean }[] = [];

            for (const file of list) {
                const fullPath = `${path}/${file.name}`;

                if (file.isDir) {
                    // Skip ignored directories and hidden directories
                    if (IGNORED_PATTERNS.includes(file.name) || file.name.startsWith(".")) {
                        continue;
                    }
                    // Recurse into non-ignored directories
                    allFiles.push(...await this.listRecursiveFiles(fullPath));
                } else {
                    // Add files to the list
                    allFiles.push({
                        name: fullPath,
                        isDir: false,
                    });
                }
            }

            return allFiles;
        } catch (error) {
            console.error(`Failed to list files in ${path}`, error);
            throw new FileOperationError(`Failed to list files in ${path}`, { path, error });
        }
    }

    async searchFiles(pattern: string, basePath: string): Promise<string[]> {
        this.ensureWorkspace();
        try {
            // console.log("=====", basePath, pattern)
            // // Using daytona sdk
            // const files = await this.workspace!.fs.searchFiles(basePath, pattern);

            // if (!files.files) {
            //     return [];
            // }
            // return files.files.map((file) => file || "");
            // Use find command with -name for glob patterns since Daytona SDK's searchFiles doesn't work properly
            // Convert glob pattern like "**/accordion.tsx" to just the filename part for find -name
            console.log("=====", basePath, pattern)
            const namePattern = pattern.includes('/') ? pattern.split('/').pop()! : pattern;
            const findCommand = `find ${basePath} -type f -name "${namePattern}" 2>/dev/null`;

            const response = await this.workspace!.process.executeCommand(findCommand);
            const stdout = response?.result || response?.artifacts?.stdout || '';

            if (!stdout) {
                return [];
            }

            const files = stdout
                .split('\n')
                .map((f: string) => f.trim())
                .filter((f: string) => f.length > 0);

            return files;
        } catch (error) {
            console.error(`Failed to search files in ${basePath}`, error);
            return [];
        }
    }

    // ============================================================================
    // Process Operations
    // ============================================================================

    async runCommand(command: string, options: { async?: boolean; timeout?: number, sessionName?: string } = {}): Promise<CommandExecutionResult> {
        this.ensureWorkspace();
        console.log("🔥 Executing command", command);
        try {
            // Ensure session exists before executing command
            await this.ensureSession(options.sessionName || "command-execution");

            if (options.async) {

                const response = await this.workspace!.process.executeSessionCommand(options.sessionName || "command-execution", {
                    command,
                    async: options.async || false,
                });

                return {
                    cmdId: response?.cmdId,
                    stdout: response?.stdout,
                    stderr: response?.stderr,
                    exitCode: response?.exitCode,
                };
            } else {
                const response = await this.workspace!.process.executeCommand(command);
                return {
                    stdout: response?.result,
                    exitCode: response?.exitCode,
                };
            }
        } catch {
            console.error("Failed to execute command", { command });
            throw new SessionError("Failed to execute command", { command });
        }
    }

    async ensureSession(sessionName: string): Promise<boolean> {
        this.ensureWorkspace();
        try {
            const existingSession = await this.workspace!.process.getSession(sessionName);
            if (existingSession) {
                console.log(`Session ${sessionName} already exists`);
                return true;
            } else {
                await this.workspace!.process.createSession(sessionName);
                console.log(`Session ${sessionName} created successfully`);
                return true;
            }
        } catch {
            await this.workspace!.process.createSession(sessionName);
            console.log(`Session ${sessionName} created successfully`);
            return true;
        }
    }

    async getTerminalLogs(commandId: string): Promise<string> {
        // eslint-disable-next-line no-async-promise-executor -- Intentional: streaming pattern requires async executor
        return new Promise(async (resolve) => {
            try {
                this.ensureWorkspace();

                await this.ensureSession("main");

                const allLogs = "";
                const lastUpdateTime = Date.now();
                // eslint-disable-next-line prefer-const -- Used before assignment in checkInactivity closure
                let timeoutId: NodeJS.Timeout;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Daytona SDK stream type
                let logStream: any = null;

                const checkInactivity = () => {
                    const inactiveTime = Date.now() - lastUpdateTime;
                    if (inactiveTime > 2000) {
                        if (logStream && typeof logStream.abort === "function") {
                            try {
                                logStream.abort();
                            } catch {
                                console.error("Error aborting log stream");
                            }
                        }
                        clearInterval(timeoutId);
                        resolve(allLogs || "No logs found");
                    }
                };

                timeoutId = setInterval(checkInactivity, 1000);

                const maxTimeoutId = setTimeout(() => {
                    clearInterval(timeoutId);
                    if (logStream && typeof logStream.abort === "function") {
                        try {
                            logStream.abort();
                        } catch {
                            console.error("Error aborting log stream");
                        }
                    }
                    resolve(allLogs || "No logs found");
                }, 15000);

                logStream = this.workspace!.process
                    .getSessionCommandLogs("main", commandId)
                    .catch((error: unknown) => {
                        clearInterval(timeoutId);
                        clearTimeout(maxTimeoutId);
                        console.error("Error in log streaming", error);
                        resolve(allLogs || "No error logs found");
                    });
            } catch (error) {
                console.error("Error in fetching logs", error);
                resolve("No error logs found");
            }
        });
    }

    async listSessions(): Promise<SessionInfo[]> {
        this.ensureWorkspace();
        try {
            const sessions = await this.workspace!.process.listSessions();
            return sessions.map((s) => ({
                sessionId: s.sessionId || "",
                name: s.sessionId || "",
                status: "active",
            }));
        } catch (error) {
            console.error("Failed to list sessions", error);
            throw new SessionError("Failed to list sessions", { error });
        }
    }

    async deleteSession(sessionName: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.process.deleteSession(sessionName);
            console.log(`Deleted session: ${sessionName}`);
        } catch (error) {
            console.error(`Failed to delete session ${sessionName}`, error);
            throw new SessionError(`Failed to delete session ${sessionName}`, { sessionName, error });
        }
    }

    async deleteAllSessions(): Promise<void> {
        this.ensureWorkspace();
        try {
            const sessions = await this.workspace!.process.listSessions();
            await Promise.all(
                sessions.map((session) =>
                    this.workspace!.process.deleteSession(session.sessionId || "").catch((error) =>
                        console.error(`Failed to delete session ${session.sessionId}`, error)
                    )
                )
            );
            console.log(`Deleted ${sessions.length} sessions`);
        } catch (error) {
            console.error("Failed to list or delete sessions", error);
        }
    }

    // ============================================================================
    // Git Operations
    // ============================================================================

    async gitInit(path: string): Promise<void> {
        await this.runCommand(`cd ${path} && git init && git branch -M main`);
        console.log("Git init completed...");
    }

    async gitCommit(path: string, message: string, author: string, email: string): Promise<string> {
        this.ensureWorkspace();
        try {
            await this.workspace!.git.add(path, ["."]);

            const response = await this.workspace!.git.commit(
                path,
                message,
                author,
                email,
                false
            );

            console.log("Git commit completed", { commitSha: response.sha });
            return response.sha;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error("Failed to commit changes", message);
            throw new SandboxError("Failed to commit changes", "GIT_COMMIT_ERROR", { error });
        }
    }

    async gitClone(url: string, path: string, branch?: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.git.clone(url, path, branch || "main");
            console.log("Repository cloned successfully...");
        } catch (error) {
            console.error("Failed to clone repository", error);
            throw new SandboxError("Failed to clone repository", "CLONE_REPOSITORY_ERROR", { error });
        }
    }

    async gitPushRelace(path: string): Promise<void> {
        try {
            const relaceCreds = RelaceService.getGitCredentials();
            await this.workspace!.git.push(path, relaceCreds.username, relaceCreds.token);
            console.log("Pushed to Relace");
        } catch (error) {
            console.error("Failed to push to remote", error);
            throw new SandboxError("Failed to push to remote", "GIT_PUSH_ERROR", { error });
        }
    }

    async gitPushGithub(path: string, branch?: string): Promise<void> {
        try {
            await this.runCommand(`cd ${path} && git push github ${branch || "main"}`);
            console.log("Pushed to GitHub!");
        } catch (error) {
            console.error("Failed to push to remote", error);
            throw new SandboxError("Failed to push to remote", "GIT_PUSH_ERROR", { error });
        }
    }

    async gitPull(path: string, username: string, token: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.runCommand(`cd ${path} && git reset --hard HEAD`);
            console.log("Reset local changes");

            await this.workspace!.git.pull(path, username, token);
            console.log("Git pull completed successfully");
        } catch (error) {
            console.error("Failed to pull from remote", error);
            throw new SandboxError("Failed to pull from remote", "GIT_PULL_ERROR", { error });
        }
    }

    async gitAddRemote(path: string, remoteUrl: string, isOrigin: boolean = true): Promise<void> {
        try {
            // const repoUrlWithAuth = remoteUrl.replace(
            //     "https://",
            //     `https://${username}:${token}@`
            // );

            await this.runCommand(`cd ${path} && git remote add ${isOrigin ? 'origin' : 'github'} "${remoteUrl}"`);
            console.log("Git remote added successfully");
        } catch (error) {
            console.error("Failed to add Git remote", error);
            throw new SandboxError("Failed to add Git remote", "GIT_REMOTE_ERROR", { error });
        }
    }

    async gitRemoveRemote(path: string): Promise<void> {
        try {
            await this.runCommand(`cd ${path} && git remote remove origin`);
            console.log("Git remote removed successfully");
        } catch (error) {
            console.error("Failed to remove Git remote", error);
        }
    }

    async gitStatus(path: string): Promise<string> {
        try {
            const result = await this.runCommand(`cd ${path} && git status`);
            return result?.stdout || "";
        } catch (error) {
            console.error("Failed to get git status", error);
            return "";
        }
    }

    async gitAdd(path: string, files: string[]): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.workspace!.git.add(path, files);
            console.log("Git add completed...");
        } catch (error) {
            console.error("Failed to add files to git", error);
            throw new SandboxError("Failed to add files to git", "GIT_ADD_ERROR", { error });
        }
    }

    async gitResetChanges(path: string): Promise<void> {
        this.ensureWorkspace();
        try {
            await this.runCommand(`cd ${path} && git reset --hard HEAD`);
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error("Failed to reset changes", message);
            throw new SandboxError("Failed to reset changes", "GIT_RESET_ERROR", { error });
        }
    }

    // ============================================================================
    // Preview & URLs
    // ============================================================================

    async startApplication(restart?: boolean): Promise<CommandExecutionResult> {
        const rootDir = await this.getRootDir();
        console.log("Starting web application...", { rootDir, restart });

        if (restart) {
            await this.deleteAllSessions();
        }
        // Start the dev server
        const command = await this.runCommand(
            `cd ${rootDir} && npm run dev`,
            { async: true, sessionName: "main" }
        );

        return command;
    }

    async getPreviewUrl(port: number): Promise<string> {
        this.ensureWorkspace();
        try {
            const link = await this.workspace!.getPreviewLink(port);
            return link.url;
        } catch {
            console.error("Failed to get preview URL");
            throw new SandboxError("Failed to get preview URL", "PREVIEW_ERROR", { port });
        }
    }

    // ============================================================================
    // Helper Methods
    // ============================================================================

    async getRootDir(): Promise<string> {
        if (this.rootDir) {
            return this.rootDir;
        }

        this.ensureWorkspace();
        this.rootDir = await this.workspace!.getUserHomeDir() || "/home/daytona";
        return this.rootDir;
    }

    private ensureWorkspace(): void {
        if (!this.workspace) {
            throw new SandboxError(
                "No workspace available. Call create() or get() first.",
                "NO_WORKSPACE",
                {}
            );
        }
    }

    // ============================================================================
    // Additional Helper for getting workspace instance
    // ============================================================================

    getWorkspace(): Sandbox | null {
        return this.workspace;
    }
}

