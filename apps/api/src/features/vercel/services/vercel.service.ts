import crypto from "crypto";
import { VERCEL_CONFIG } from "../config/vercel.config";
import { getOrRecreateSandbox, type FileUpload } from "@/sandbox";
import { RelaceService } from "@/features/relace";
import type { Project } from "@/lib/schema";

export interface DeploymentFile {
    file: string;
    sha: string;
    size: number;
}

export interface DeploymentResult {
    id: string;
    url: string;
    readyState: "QUEUED" | "BUILDING" | "READY" | "ERROR" | "CANCELED";
    createdAt: number;
    buildingAt?: number;
    ready?: number;
    error?: {
        code: string;
        message: string;
    };
    alias?: string[];
    projectId?: string;
}

// Types for SSE streaming
export type DeploymentLogLevel = 'info' | 'warning' | 'error' | 'success' | 'debug';

export interface DeploymentLogEntry {
    id: string;
    timestamp: string;
    level: DeploymentLogLevel;
    message: string;
    source?: string;
}

export type StreamEventType = 'log' | 'status' | 'error' | 'complete';

export interface StreamEvent {
    type: StreamEventType;
    data: any;
}

export class VercelDeploymentService {
    /**
     * Generate SHA1 hash for file content
     */
    private static generateSha(content: string | Buffer): string {
        const buffer = typeof content === "string" ? Buffer.from(content) : content;
        return crypto.createHash("sha1").update(buffer).digest("hex");
    }

    /**
     * Upload a single file to Vercel
     */
    private static async uploadFile(
        token: string,
        content: string | Buffer,
        sha: string
    ): Promise<void> {
        // For fetch compatibility, convert to appropriate type
        let bodyContent;
        let size: number;

        if (typeof content === "string") {
            bodyContent = content;
            size = Buffer.byteLength(content);
        } else {
            // Use ArrayBuffer for binary content (compatible with fetch)
            bodyContent = content.buffer.slice(
                content.byteOffset,
                content.byteOffset + content.byteLength
            ) as ArrayBuffer;
            size = content.length;
        }

        const response = await fetch(`${VERCEL_CONFIG.apiBaseUrl}${VERCEL_CONFIG.fileUploadEndpoint}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/octet-stream",
                "x-vercel-digest": sha,
                "Content-Length": size.toString(),
            },
            body: bodyContent,
        });

        if (!response.ok && response.status !== 409) {
            // 409 means file already exists, which is fine
            const errorText = await response.text();
            throw new Error(`Failed to upload file: ${response.status} ${errorText}`);
        }
    }

    /**
     * Check if file should be deployed
     */
    private static shouldDeployFile(path: string): boolean {
        // Skip .git directory
        if (path.startsWith(".git/") || path === ".git") {
            return false;
        }
        // Skip node_modules
        if (path.includes("node_modules/") || path === "node_modules") {
            return false;
        }
        // Skip .env files (they may contain secrets)
        if (path.startsWith(".env") || path.includes("/.env")) {
            return false;
        }
        // Skip lock files (will be regenerated during build)
        if (path === "package-lock.json" || path === "yarn.lock" || path === "pnpm-lock.yaml") {
            return false;
        }
        return true;
    }

    /**
     * Get deployment status
     */
    static async getDeploymentStatus(
        token: string,
        deploymentId: string
    ): Promise<DeploymentResult> {
        const response = await fetch(
            `${VERCEL_CONFIG.apiBaseUrl}${VERCEL_CONFIG.deploymentEndpoint}/${deploymentId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (!response.ok) {
            throw new Error(`Failed to get deployment status: ${response.statusText}`);
        }

        const data: any = await response.json();
        return data as DeploymentResult;
    }

    /**
     * Get the stable production URL for a Vercel project
     * This returns the .vercel.app domain that remains constant across deployments
     */
    static async getProjectProductionUrl(
        token: string,
        vercelProjectId: string
    ): Promise<string | null> {
        try {
            const response = await fetch(
                `${VERCEL_CONFIG.apiBaseUrl}/v9/projects/${vercelProjectId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                console.error(`[VercelDeploymentService] Failed to get project: ${response.statusText}`);
                return null;
            }

            const project: any = await response.json();

            // The project has targets.production.alias which contains the stable URLs
            // Or we can use the project name to construct the stable URL
            if (project.targets?.production?.alias && project.targets.production.alias.length > 0) {
                // Find the .vercel.app domain (the stable one)
                const stableAlias = project.targets.production.alias.find(
                    (alias: string) => alias.endsWith('.vercel.app')
                );
                if (stableAlias) {
                    return `https://${stableAlias}`;
                }
                // Fallback to first alias
                return `https://${project.targets.production.alias[0]}`;
            }

            // Fallback: construct from project name
            if (project.name) {
                return `https://${project.name}.vercel.app`;
            }

            return null;
        } catch (error) {
            console.error('[VercelDeploymentService] Failed to get project production URL:', error);
            return null;
        }
    }

    /**
     * Helper to create a log entry
     */
    private static createLogEntry(
        message: string,
        level: DeploymentLogLevel = 'info',
        source?: string
    ): DeploymentLogEntry {
        return {
            id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
            timestamp: new Date().toISOString(),
            level,
            message,
            source,
        };
    }

    /**
     * Fetch deployment build logs from Vercel API
     * Uses the builds endpoint to get detailed build output
     */
    private static async fetchDeploymentLogs(
        token: string,
        deploymentId: string
    ): Promise<string[]> {
        try {
            // First, get the deployment to find build IDs
            const deploymentResponse = await fetch(
                `${VERCEL_CONFIG.apiBaseUrl}/v13/deployments/${deploymentId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!deploymentResponse.ok) {
                return [];
            }

            const deployment: any = await deploymentResponse.json();

            // Get build logs if builds exist
            if (deployment.builds && deployment.builds.length > 0) {
                const allLogs: string[] = [];

                for (const build of deployment.builds) {
                    try {
                        const logsResponse = await fetch(
                            `${VERCEL_CONFIG.apiBaseUrl}/v1/deployments/${deploymentId}/builds/${build.id}/logs`,
                            {
                                headers: {
                                    Authorization: `Bearer ${token}`,
                                },
                            }
                        );

                        if (logsResponse.ok) {
                            const logs = await logsResponse.text();
                            if (logs) {
                                allLogs.push(...logs.split('\n').filter(line => line.trim()));
                            }
                        }
                    } catch (error) {
                        console.error(`[VercelDeploymentService] Failed to fetch logs for build ${build.id}:`, error);
                    }
                }

                return allLogs;
            }

            // Fallback to events endpoint if no builds
            const eventsResponse = await fetch(
                `${VERCEL_CONFIG.apiBaseUrl}/v3/deployments/${deploymentId}/events`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!eventsResponse.ok) {
                return [];
            }

            const events = await eventsResponse.json();
            const logs: string[] = [];

            if (Array.isArray(events)) {
                for (const event of events) {
                    if (event.text || event.payload?.text) {
                        logs.push(event.text || event.payload.text);
                    }
                }
            }

            return logs;
        } catch (error) {
            console.error('[VercelDeploymentService] Failed to fetch deployment logs:', error);
            return [];
        }
    }

    /**
     * Stream deployment with real-time logs
     * Uses an async generator to yield SSE events
     */
    static async *deployProjectWithStream(
        token: string,
        projectId: string,
        project: Project
    ): AsyncGenerator<StreamEvent> {
        console.log(`[VercelDeploymentService] Starting streaming deployment for project ${projectId}`);

        // Step 1: Get project files
        yield {
            type: 'log',
            data: this.createLogEntry('Preparing deployment...', 'info', 'init'),
        };

        let files: FileUpload[] = [];
        try {
            if (project.relaceRepoId) { files = await RelaceService.readFiles(project.relaceRepoId); }
        } catch (error: any) {
            const sandbox = await getOrRecreateSandbox(project);
            files = await sandbox.readAllFiles();
        }

        if (files.length === 0) {
            yield {
                type: 'error',
                data: {
                    code: 'NO_FILES',
                    message: 'No project files found for deployment',
                },
            };
            return;
        }

        yield {
            type: 'log',
            data: this.createLogEntry(`Found ${files.length} files in project`, 'info', 'init'),
        };

        // Step 2: Filter and upload files
        const deployableFiles = files.filter((f: FileUpload) => this.shouldDeployFile(f.path));
        yield {
            type: 'log',
            data: this.createLogEntry(`Uploading ${deployableFiles.length} files to Vercel...`, 'info', 'upload'),
        };

        const deploymentFiles: DeploymentFile[] = [];
        const BATCH_SIZE = 10;
        let uploadedCount = 0;

        try {
            for (let i = 0; i < deployableFiles.length; i += BATCH_SIZE) {
                const batch = deployableFiles.slice(i, i + BATCH_SIZE);

                await Promise.all(
                    batch.map(async (file: FileUpload) => {
                        const content = file.encoding === "base64"
                            ? Buffer.from(file.code, "base64")
                            : file.code;
                        const sha = this.generateSha(content);
                        const size = typeof content === "string"
                            ? Buffer.byteLength(content)
                            : content.length;

                        await this.uploadFile(token, content, sha);

                        deploymentFiles.push({
                            file: file.path,
                            sha,
                            size,
                        });
                    })
                );

                uploadedCount += batch.length;
                yield {
                    type: 'log',
                    data: this.createLogEntry(
                        `Uploaded ${uploadedCount}/${deployableFiles.length} files`,
                        'info',
                        'upload'
                    ),
                };
            }
        } catch (error: any) {
            yield {
                type: 'log',
                data: this.createLogEntry(`Upload failed: ${error.message}`, 'error', 'upload'),
            };
            yield {
                type: 'error',
                data: {
                    code: 'UPLOAD_FAILED',
                    message: error.message || 'Failed to upload files',
                },
            };
            return;
        }

        yield {
            type: 'log',
            data: this.createLogEntry('All files uploaded successfully', 'success', 'upload'),
        };

        // Step 3: Create deployment
        yield {
            type: 'log',
            data: this.createLogEntry('Creating deployment on Vercel...', 'info', 'deploy'),
        };

        const vercelProjectName = `vibex-${project.name?.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 30)}-${projectId.slice(0, 8)}`;

        let deployment: DeploymentResult;
        try {
            const response = await fetch(
                `${VERCEL_CONFIG.apiBaseUrl}${VERCEL_CONFIG.deploymentEndpoint}`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: vercelProjectName,
                        files: deploymentFiles,
                        projectSettings: {
                            framework: "nextjs",
                            installCommand: "bun install",
                            buildCommand: "bun run build",
                            outputDirectory: ".next",
                        },
                        target: "production",
                    }),
                }
            );

            if (!response.ok) {
                const errorData: any = await response.json().catch(() => ({}));
                throw new Error(errorData?.error?.message || response.statusText);
            }

            deployment = await response.json() as DeploymentResult;
        } catch (error: any) {
            yield {
                type: 'log',
                data: this.createLogEntry(`Deployment creation failed: ${error.message}`, 'error', 'deploy'),
            };
            yield {
                type: 'error',
                data: {
                    code: 'DEPLOYMENT_FAILED',
                    message: error.message || 'Failed to create deployment',
                },
            };
            return;
        }

        yield {
            type: 'log',
            data: this.createLogEntry(`Deployment created: ${deployment.id}`, 'success', 'deploy'),
        };

        yield {
            type: 'status',
            data: {
                status: deployment.readyState,
                deploymentId: deployment.id,
                deploymentUrl: `https://${deployment.url}`,
            },
        };

        // Step 4: Poll for deployment status and stream logs
        yield {
            type: 'log',
            data: this.createLogEntry('Waiting for build to complete...', 'info', 'build'),
        };

        const maxAttempts = 120; // 10 minutes with 5 second intervals
        const intervalMs = 5000;
        let lastLogCount = 0;
        let previousStatus = deployment.readyState;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const status = await this.getDeploymentStatus(token, deployment.id);
            // Status changed, log it
            if (status.readyState !== previousStatus) {
                yield {
                    type: 'log',
                    data: this.createLogEntry(
                        `Build status: ${status.readyState}`,
                        'info',
                        'build'
                    ),
                };
                previousStatus = status.readyState;
            }

            // Fetch and stream deployment logs from Vercel
            const logs = await this.fetchDeploymentLogs(token, deployment.id);

            // Stream new logs
            if (logs.length > lastLogCount) {
                for (let i = lastLogCount; i < logs.length; i++) {
                    const logLine = logs[i];

                    // Determine log level from content
                    let level: DeploymentLogLevel = 'info';
                    if (logLine?.includes('Error:') || logLine?.includes('ERROR') || logLine?.includes('Failed') || logLine?.includes('failed')) {
                        level = 'error';
                    } else if (logLine?.includes('Warning:') || logLine?.includes('WARN')) {
                        level = 'warning';
                    } else if (logLine?.includes('Success') || logLine?.includes('✓')) {
                        level = 'success';
                    }

                    yield {
                        type: 'log',
                        data: this.createLogEntry(logLine || '', level, 'build'),
                    };
                }
                lastLogCount = logs.length;
            }
            // Send status update
            yield {
                type: 'status',
                data: {
                    status: status.readyState,
                    deploymentId: deployment.id,
                    deploymentUrl: `https://${deployment.url}`,
                },
            };

            if (status.readyState === "READY") {
                // Fetch final logs one more time to ensure we got everything
                const finalLogs = await this.fetchDeploymentLogs(token, deployment.id);
                if (finalLogs.length > lastLogCount) {
                    for (let i = lastLogCount; i < finalLogs.length; i++) {
                        const logLine = finalLogs[i];
                        let level: DeploymentLogLevel = 'info';
                        if (logLine?.includes('Error:') || logLine?.includes('ERROR')) {
                            level = 'error';
                        } else if (logLine?.includes('Warning:') || logLine?.includes('WARN')) {
                            level = 'warning';
                        } else if (logLine?.includes('Success') || logLine?.includes('✓')) {
                            level = 'success';
                        }

                        yield {
                            type: 'log',
                            data: this.createLogEntry(logLine || '', level, 'build'),
                        };
                    }
                }

                // Get the stable production URL (remains same across redeployments)
                let productionUrl = `https://${status.url}`;
                if (status.projectId) {
                    const stableUrl = await this.getProjectProductionUrl(token, status.projectId);
                    if (stableUrl) {
                        productionUrl = stableUrl;
                    }
                }

                yield {
                    type: 'log',
                    data: this.createLogEntry(`Deployment successful: ${productionUrl}`, 'success', 'complete'),
                };

                yield {
                    type: 'complete',
                    data: {
                        status: 'READY',
                        deploymentId: status.id,
                        deploymentUrl: productionUrl,
                    },
                };
                return;
            }

            if (status.readyState === "ERROR" || status.readyState === "CANCELED") {
                // Fetch final logs to capture error details
                const errorLogs = await this.fetchDeploymentLogs(token, deployment.id);
                if (errorLogs.length > lastLogCount) {
                    for (let i = lastLogCount; i < errorLogs.length; i++) {
                        const logLine = errorLogs[i];
                        yield {
                            type: 'log',
                            data: this.createLogEntry(logLine || '', 'error', 'build'),
                        };
                    }
                }

                yield {
                    type: 'log',
                    data: this.createLogEntry(
                        `Build ${status.readyState.toLowerCase()}: ${status.error?.message || 'Unknown error'}`,
                        'error',
                        'build'
                    ),
                };

                yield {
                    type: 'error',
                    data: {
                        code: status.readyState,
                        message: status.error?.message || `Deployment ${status.readyState.toLowerCase()}`,
                    },
                };
                return;
            }

            // Wait before next poll (shorter interval during active build)
            const pollInterval = status.readyState === "BUILDING" ? 2000 : intervalMs;
            await new Promise((resolve) => setTimeout(resolve, pollInterval));
        }

        // Timeout
        yield {
            type: 'error',
            data: {
                code: 'TIMEOUT',
                message: 'Deployment timed out after 10 minutes',
            },
        };
    }
}
