/**
 * Relace Service
 * Manages Relace repository operations for code storage
 * Relace serves as the source of truth for generated codebases
 */

import { Relace } from "@relace-ai/relace";
import type { FileUpload } from "@/sandbox";

const RELACE_API_KEY = process.env.RELACE_API_KEY || "";

interface RelaceFile {
    filename: string;
    content: string;
}

export interface RelaceRepoInfo {
    repoId: string;
    cloneUrl: string;
}

export class RelaceService {
    private static client = new Relace({ apiKey: RELACE_API_KEY });
    private static apiKey = RELACE_API_KEY;

    /**
     * Create a new Relace repository
     * @returns repoId and authenticated clone URL
     */
    static async createRepo(): Promise<RelaceRepoInfo> {
        const repo = await this.client.repo.create({});
        const repoId = repo.repo_id;
        const cloneUrl = this.getCloneUrl(repoId);

        console.log(`[RelaceService] Created repo: ${repoId}`);
        return { repoId, cloneUrl };
    }

    /**
     * Get authenticated clone URL for a Relace repo
     * Format: https://token:{API_KEY}@api.relace.run/v1/repo/{repoId}.git
     */
    static getCloneUrl(repoId: string): string {
        const baseUrl = (process.env.RELACE_REPO_API_URL || 'https://api.relace.run/v1/repo').replace(/^https?:\/\//, '');
        return `https://token:${this.apiKey}@${baseUrl}/${repoId}.git`;
    }

    /**
     * Read all files from a Relace repository
     * Uses relaceClient.repo.clone() to fetch files
     * @returns files in FileUpload format for compatibility with existing code
     */
    static async readFiles(repoId: string): Promise<FileUpload[]> {
        console.log(`[RelaceService] Reading files from repo: ${repoId}`);

        const repoData = await this.client.repo.clone(repoId);
        const relaceFiles: RelaceFile[] = repoData?.files || [];

        const files: FileUpload[] = relaceFiles.map((file) => ({
            path: file.filename,
            code: file.content,
            encoding: 'text' as const,
        }));

        console.log(`[RelaceService] Loaded ${files.length} files from Relace`);
        return files;
    }


    /**
     * Read all files from a Relace repository
     * Uses relaceClient.repo.clone() to fetch files
     * @returns files in FileUpload format for compatibility with existing code
     */
    static async writeFiles(repoId: string, files: { path: string; code: string }[]): Promise<{ repo_id: string; repo_head: string }> {
        console.log(`[RelaceService] Writing files to repo: ${repoId}`);

        const result = await this.client.repo.update(repoId, {
            source: {
                type: 'diff',
                operations: files.map((file) => ({
                    type: 'write',
                    filename: file.path,
                    content: file.code,
                })),
            },
        });
        console.log({ result })
        return result;
    }


    /**
     * Get git credentials for pushing to Relace
     * Username is always "token", password is the API key
     */
    static getGitCredentials(): { username: string; token: string } {
        return {
            username: "token",
            token: this.apiKey,
        };
    }

    /**
     * Delete a Relace repository
     * Used for cleanup when project is deleted
     */
    static async deleteRepo(repoId: string): Promise<void> {
        try {
            await this.client.repo.delete(repoId);
            console.log(`[RelaceService] Deleted repo: ${repoId}`);
        } catch (error) {
            console.error(`[RelaceService] Failed to delete repo ${repoId}:`, error);
            // Don't throw - deletion failure shouldn't block other operations
        }
    }

    /**
     * Check if Relace is properly configured
     */
    static isConfigured(): boolean {
        return Boolean(this.apiKey);
    }
}
