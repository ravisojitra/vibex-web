import { db } from "@/lib/db";
import { projects, message, type Project } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { CredentialProviderService } from "./credential-provider.service";
import { getOrRecreateSandbox } from "@/sandbox";

export class SyncService {
    /**
     * Commit changes and push to Relace (source of truth) and GitHub (if connected).
     *
     * Flow:
     * 1. Commit changes in sandbox
     * 2. Push to Relace (origin remote) - always
     * 3. Push to GitHub (github remote) - only if user has connected
     */
    static async commitAndPushToGitHub(
        projectData: Project,
        userId: string,
        commitMessage: string
    ): Promise<{ success: boolean; commitSha?: string; error?: string }> {

        try {
            const sandbox = await getOrRecreateSandbox(projectData);

            // Commit changes
            const commitSha = await sandbox.gitCommit(commitMessage);
            await sandbox.gitPushRelace();

            // Push to GitHub if user has connected
            if (projectData.gitRepositoryUrl) {
                await sandbox.gitPushGithub();
            }

            return { success: true, commitSha };
        } catch (error: any) {
            console.error("[SyncService] Failed to commit and push:", error.message);
            return { success: false, error: error.message };
        }
    }

    static async pullFromGitHub(
        projectId: string,
        userId: string
    ): Promise<{ success: boolean; error?: string }> {

        try {
            const [project] = await db
                .select()
                .from(projects)
                .where(eq(projects.id, projectId))
                .limit(1);

            if (!project || !project.sandboxId || !project.gitRepositoryUrl) {
                throw new Error("Project, sandbox, or git repository not found");
            }

            const creds = await CredentialProviderService.getGitCredentials(userId, "user");
            const sandbox = await getOrRecreateSandbox(project);

            const pullSuccess = await sandbox.gitPull(creds.username, creds.token);
            if (!pullSuccess) {
                throw new Error("Git pull failed");
            }

            return { success: true };
        } catch (error: any) {
            console.error("Failed to pull from GitHub:", error);
            return { success: false, error: error.message };
        }
    }

    static async handleWebhookPush(
        projectId: string,
        userId: string,
        commitMessage: string,
        commitSha: string
    ): Promise<{ success: boolean; error?: string }> {
        try {
            await db.insert(message).values({
                projectId,
                role: "user",
                parts: [
                    {
                        type: "text",
                        text: `Manual commit from GitHub:\nMessage: ${commitMessage}`,
                    },
                ],
                attachments: [],
                createdAt: new Date(),
                gitCommitSha: commitSha,
            });

            const pullResult = await this.pullFromGitHub(projectId, userId);

            return pullResult;
        } catch (error: any) {
            console.error("Failed to handle webhook push:", error);
            return { success: false, error: error.message };
        }
    }

    static async resetChanges(
        projectData: Project,
    ): Promise<{ success: boolean; error?: string }> {
        try {
            const sandbox = await getOrRecreateSandbox(projectData);
            await sandbox.gitResetChanges();
            return { success: true };
        } catch (error: any) {
            console.error("Failed to commit and push:", error.message);
            return { success: false, error: error.message };
        }
    }
}
