import type { Context } from "hono";
import { db } from "@/lib/db";
import { projects, userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { APIError } from "@/lib/errors";
import { CredentialProviderService } from "../services/credential-provider.service";
import { GitHubRepositoryService } from "../services/repository.service";
import { getOrRecreateSandbox } from "@/sandbox";
import { getProjectByIdAction } from "@/features/project";
import { checkProjectAccess } from "@/features/project/project.actions";

export async function transferRepository(c: Context) {
  const user = c.get("user");

  if (!user?.id) {
    throw new APIError("unauthorized:api", "User not authenticated");
  }

  const projectId = c.req.param("projectId");
  const { targetOwner } = await c.req.json().catch(() => ({}));

  try {
    const project = await getProjectByIdAction(projectId)

    if (!project) {
      throw new APIError("not_found:api", "Project not found");
    }
    await checkProjectAccess(project, user?.id, user?.role, "write")

    if (project.gitRepositoryUrl) {
      return c.json({
        success: true,
        data: {
          repoUrl: project.gitRepositoryUrl,
          alreadyTransferred: true,
          message: "Repository already connected to your GitHub account",
        },
      });
    }

    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, user.id))
      .limit(1);

    const isConnected = !!config?.githubAppInstallationId && !!config?.githubUserAccessToken;
    if (!isConnected) {
      throw new APIError(
        "unauthorized:api",
        "GitHub not connected. Please connect your GitHub account first."
      );
    }
    const owner = targetOwner || config?.githubUsername || null;
    if (!owner) {
      throw new APIError("bad_request:api", "Could not determine target owner");
    }

    const finalRepoName = `vibex-${project.name.toLowerCase().replace(/\s+/g, "-")}-${projectId.substring(0, 8)}`;
    const username = config?.githubUsername || null;

    if (!username) {
      throw new APIError("bad_request:api", "GitHub username not found");
    }

    const newRepo = await GitHubRepositoryService.createUserRepository(user.id, username, owner, project, finalRepoName);
    console.log(`[GitHubRoutes] Repository created: ${newRepo.html_url}`);

    const creds = await CredentialProviderService.getGitCredentials(user.id, "user");

    const sandbox = await getOrRecreateSandbox(project);
    const rootDir = await sandbox.getRootDir();

    // Add GitHub as secondary remote (Relace is origin)
    // Format: git remote add github "https://username:token@github.com/owner/repo"
    console.log("[GitHubRoutes] Adding GitHub as secondary remote...");
    const githubUrlWithAuth = newRepo.html_url.replace(
      'https://',
      `https://${creds.username}:${creds.token}@`
    );
    await sandbox.gitAddRemote(githubUrlWithAuth, false)

    // Push all commits to GitHub
    console.log("[GitHubRoutes] Pushing all commits to GitHub...");
    await sandbox.gitPushGithub()

    await db
      .update(projects)
      .set({
        gitRepositoryUrl: newRepo.html_url,
        transferredAt: new Date(),
      })
      .where(eq(projects.id, projectId));

    return c.json({
      success: true,
      data: {
        repoUrl: newRepo.html_url,
        repoOwner: username,
        message: "Repository successfully connected to your GitHub account",
        alreadyTransferred: false,
      },
    });
  } catch (error: any) {
    console.error("Transfer error:", error);

    if (error instanceof APIError) {
      throw error;
    }

    throw new APIError("bad_request:api", error.message || "Failed to transfer repository");
  }
}
