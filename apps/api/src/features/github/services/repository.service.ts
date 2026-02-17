import type { Project } from "@/lib/schema";
import { GITHUB_OAUTH_CONFIG } from "../config/oauth.config";
import { APIError } from "@/lib/errors";
import { Octokit } from "@octokit/rest";
import * as fs from "fs";
import * as path from "path";
import { CredentialProviderService } from "./credential-provider.service";

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  clone_url: string;
  default_branch: string;
}

interface CreateRepoOptions {
  name: string;
  description?: string;
  private?: boolean;
  autoInit?: boolean;
}

/**
 * GitHub Repository Service
 * Handles repository CRUD operations via GitHub API
 */
export class GitHubRepositoryService {

  static async createUserRepository(userId: string, username: string, targetOwner: string, project: Project, repoName: string) {

    const oauthToken = await CredentialProviderService.getUserOAuthToken(userId);
    const octokit = new Octokit({ auth: oauthToken });

    let response;
    if (targetOwner !== username) {
      // Create in organization
      response = await octokit.repos.createInOrg({
        org: targetOwner,
        name: repoName,
        private: true,
        auto_init: false,
      });
    } else {
      // Create in personal account
      response = await octokit.repos.createForAuthenticatedUser({
        name: repoName,
        private: true,
        auto_init: false,
      });
    }

    const userRepo = {
      clone_url: response.data.clone_url,
      html_url: response.data.html_url,
    };
    return userRepo
  }

  /**
   * Create a blank GitHub repository using installation token
   */
  static async createBlankRepository(
    installationToken: string,
    options: CreateRepoOptions,
    installationId?: string
  ): Promise<GitHubRepo> {
    try {
      const octokit = new Octokit({
        auth: installationToken,
      });

      const createRepoResponse = await octokit.repos.createForAuthenticatedUser({
        name: options.name,
        description: options.description || "",
        private: options.private ?? true,
        auto_init: false,
      });

      return {
        id: createRepoResponse.data.id,
        name: createRepoResponse.data.name,
        full_name: createRepoResponse.data.full_name,
        html_url: createRepoResponse.data.html_url,
        clone_url: createRepoResponse.data.clone_url,
        default_branch: createRepoResponse.data.default_branch || "main",
      };
    } catch (error: any) {
      console.error("Error creating blank repository:", error);
      throw new APIError(
        "bad_request:github",
        `Failed to create blank repository: ${error.message}`
      );
    }
  }

  /**
   * Create a new GitHub repository from local folder
   */
  static async createRepositoryFromLocalFolder(
    accessToken: string,
    localFolderPath: string,
    options: CreateRepoOptions
  ): Promise<GitHubRepo> {
    try {
      const octokit = new Octokit({
        auth: accessToken,
      });

      console.log(`Creating repository from local folder: ${localFolderPath}`);

      // Step 1: Create repository with auto_init to get an initial commit
      const createRepoResponse = await octokit.repos.createForAuthenticatedUser({
        name: options.name,
        description: options.description || "",
        private: options.private ?? true,
        auto_init: true, // Create initial commit with README
      });

      const repo = createRepoResponse.data;
      const owner = repo.owner!.login;

      console.log(`Repository created: ${repo.html_url}`);

      // Wait a bit for GitHub to finish initializing the repository
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Step 2: Get the current main branch reference
      const refResponse = await octokit.git.getRef({
        owner,
        repo: options.name,
        ref: 'heads/main',
      });
      const currentCommitSha = refResponse.data.object.sha;

      console.log(`Current commit SHA: ${currentCommitSha}`);

      // Step 3: Get all files from local folder recursively
      const files = await this.getAllFilesRecursively(localFolderPath);
      console.log(`Found ${files.length} files to upload`);

      // Step 4: Create blobs for all files
      const blobs = await Promise.all(
        files.map(async (file) => {
          console.log({ file })
          const content = fs.readFileSync(file.absolutePath);
          const blob = await octokit.git.createBlob({
            owner,
            repo: options.name,
            content: content.toString('base64'),
            encoding: 'base64',
          });
          return {
            path: file.relativePath,
            mode: '100644' as const,
            type: 'blob' as const,
            sha: blob.data.sha,
          };
        })
      );

      console.log(`Created ${blobs.length} blobs`);

      // Step 5: Create a tree with all files
      const tree = await octokit.git.createTree({
        owner,
        repo: options.name,
        tree: blobs,
      });

      console.log(`Created tree: ${tree.data.sha}`);

      // Step 6: Create commit with the initial commit as parent
      const commit = await octokit.git.createCommit({
        owner,
        repo: options.name,
        message: 'Initial commit from boilerplate',
        tree: tree.data.sha,
        parents: [currentCommitSha],
      });

      console.log(`Created commit: ${commit.data.sha}`);

      // Step 7: Update main branch to point to new commit
      await octokit.git.updateRef({
        owner,
        repo: options.name,
        ref: 'heads/main',
        sha: commit.data.sha,
        force: true,
      });

      console.log(`Updated main branch to new commit`);

      return {
        id: repo.id,
        name: repo.name,
        full_name: repo.full_name,
        html_url: repo.html_url,
        clone_url: repo.clone_url!,
        default_branch: "main",
      };
    } catch (error: any) {
      if (error instanceof APIError) throw error;

      console.error("Failed to create repository from local folder:", error);

      // Handle name already exists error
      if (error.status === 422 && error.response?.data?.errors?.some((e: any) => e.field === "name")) {
        const timestamp = Date.now();
        const newName = `${options.name}-${timestamp}`;
        console.log(`Repository name conflict, retrying with: ${newName}`);

        return this.createRepositoryFromLocalFolder(
          accessToken,
          localFolderPath,
          { ...options, name: newName }
        );
      }

      // Provide better error messages
      const errorMessage = error.response?.data?.message || error.message || "Unknown error";
      throw new APIError(
        "bad_request:github",
        `Failed to create repository from local folder: ${errorMessage}`
      );
    }
  }

  /**
   * Helper function to get all files recursively from a directory
   */
  private static async getAllFilesRecursively(
    dirPath: string,
    basePath: string = dirPath
  ): Promise<Array<{ relativePath: string; absolutePath: string }>> {
    const files: Array<{ relativePath: string; absolutePath: string }> = [];

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      // Skip specific directories and files, but keep important dotfiles
      const shouldSkip =
        entry.name === 'node_modules' ||
        entry.name === '.git' ||
        entry.name === '.next' ||
        entry.name === 'dist' ||
        entry.name === 'build' ||
        entry.name === '.DS_Store';

      if (shouldSkip) {
        continue;
      }

      if (entry.isDirectory()) {
        const subFiles = await this.getAllFilesRecursively(fullPath, basePath);
        files.push(...subFiles);
      } else if (entry.isFile()) {
        const relativePath = path.relative(basePath, fullPath);
        files.push({
          relativePath,
          absolutePath: fullPath,
        });
      }
    }

    return files;
  }

  /**
   * Create a new GitHub repository from a template
   */
  static async createRepositoryFromTemplate(
    accessToken: string,
    templateOwner: string,
    templateRepo: string,
    options: CreateRepoOptions
  ): Promise<GitHubRepo> {
    try {
      const octokit = new Octokit({
        auth: accessToken,
      });

      console.log(`Creating repository from template: ${templateOwner}/${templateRepo}`);

      const { data } = await octokit.repos.get({
        owner: templateOwner,
        repo: templateRepo
      });
      console.log({ data });

      const response = await octokit.repos.createUsingTemplate({
        template_owner: templateOwner,
        template_repo: templateRepo,
        name: options.name,
        owner: templateOwner,
        description: options.description || "",
        private: options.private ?? true,
        include_all_branches: false, // Only copy default branch
        headers: {
          'X-GitHub-Api-Version': '2022-11-28'
        }

      });

      return {
        id: response.data.id,
        name: response.data.name,
        full_name: response.data.full_name,
        html_url: response.data.html_url,
        clone_url: response.data.clone_url,
        default_branch: response.data.default_branch || "main",
      };
    } catch (error: any) {
      if (error instanceof APIError) throw error;

      console.error("Failed to create repository from template:", error);

      // Handle name already exists error
      if (error.status === 422 && error.response?.data?.errors?.some((e: any) => e.field === "name")) {
        const timestamp = Date.now();
        const newName = `${options.name}-${timestamp}`;
        console.log(`Repository name conflict, retrying with: ${newName}`);

        return this.createRepositoryFromTemplate(
          accessToken,
          templateOwner,
          templateRepo,
          { ...options, name: newName }
        );
      }

      // Provide better error messages
      const errorMessage = error.response?.data?.message || error.message || "Unknown error";
      throw new APIError(
        "bad_request:github",
        `Failed to create repository from template: ${errorMessage}`
      );
    }
  }

  /**
   * Create a new GitHub repository
   */
  static async createRepository(
    accessToken: string,
    options: CreateRepoOptions
  ): Promise<GitHubRepo> {
    try {
      // Use Octokit for better GitHub App token support
      const octokit = new Octokit({
        auth: accessToken,
        // Important: Use token authentication for both OAuth and Installation tokens
        authStrategy: undefined
      });

      const response = await octokit.repos.createForAuthenticatedUser({
        name: options.name,
        description: options.description || "",
        private: options.private ?? true,
        auto_init: options.autoInit ?? true,
      });

      return {
        id: response.data.id,
        name: response.data.name,
        full_name: response.data.full_name,
        html_url: response.data.html_url,
        clone_url: response.data.clone_url,
        default_branch: response.data.default_branch || "main",
      };
    } catch (error: any) {
      if (error instanceof APIError) throw error;

      console.error("Failed to create repository:", error);

      // Handle name already exists error
      if (error.status === 422 && error.response?.data?.errors?.some((e: any) => e.field === "name")) {
        // Try with timestamp suffix
        const timestamp = Date.now();
        const newName = `${options.name}-${timestamp}`;
        console.log(`Repository name conflict, retrying with: ${newName}`);

        return this.createRepository(accessToken, { ...options, name: newName });
      }

      // Provide better error messages
      const errorMessage = error.response?.data?.message || error.message || "Unknown error";
      throw new APIError(
        "bad_request:github",
        `Failed to create repository: ${errorMessage}`
      );
    }
  }

  /**
   * Get repository information
   */
  static async getRepository(
    accessToken: string,
    owner: string,
    repo: string
  ): Promise<GitHubRepo> {
    try {
      const response = await fetch(
        `${GITHUB_OAUTH_CONFIG.apiBaseUrl}/repos/${owner}/${repo}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github.v3+json",
          },
        }
      );

      if (!response.ok) {
        throw new APIError("not_found:github", "Repository not found");
      }

      return await response.json();
    } catch (error) {
      if (error instanceof APIError) throw error;
      console.error("Failed to get repository:", error);
      throw new APIError("bad_request:github", "Failed to get repository");
    }
  }

  /**
   * Delete a repository
   */
  static async deleteRepository(
    accessToken: string,
    owner: string,
    repo: string
  ): Promise<void> {
    try {
      console.log(`Deleting repository: ${owner}/${repo}`);

      const response = await fetch(
        `${GITHUB_OAUTH_CONFIG.apiBaseUrl}/repos/${owner}/${repo}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github.v3+json",
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.message || response.statusText || "Unknown error";

        // Provide specific error messages based on status code
        if (response.status === 404) {
          console.log(`Repository ${owner}/${repo} not found or already deleted`);
          return; // Don't throw for 404, consider it success
        } else if (response.status === 403) {
          throw new APIError("unauthorized:github", `Insufficient permissions to delete repository ${owner}/${repo}`);
        } else if (response.status === 401) {
          throw new APIError("unauthorized:github", "Invalid or expired GitHub access token");
        } else {
          throw new APIError("bad_request:github", `Failed to delete repository: ${errorMessage}`);
        }
      }

      console.log(`Successfully deleted repository: ${owner}/${repo}`);
    } catch (error) {
      if (error instanceof APIError) throw error;
      console.error("Failed to delete repository:", error);
      throw new APIError("bad_request:github", `Failed to delete repository: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get file content from repository
   */
  static async getFileContent(
    accessToken: string,
    owner: string,
    repo: string,
    path: string,
    branch = "main"
  ): Promise<string> {
    try {
      const response = await fetch(
        `${GITHUB_OAUTH_CONFIG.apiBaseUrl}/repos/${owner}/${repo}/contents/${path}?ref=${branch}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github.v3+json",
          },
        }
      );

      if (!response.ok) {
        throw new APIError("not_found:github", "File not found");
      }

      const data = await response.json();
      return Buffer.from(data.content, "base64").toString("utf-8");
    } catch (error) {
      if (error instanceof APIError) throw error;
      console.error("Failed to get file content:", error);
      throw new APIError("bad_request:github", "Failed to get file content");
    }
  }

  /**
   * Get the SHA of a file (needed for updates/deletes)
   */
  static async getFileSha(
    accessToken: string,
    owner: string,
    repo: string,
    path: string,
    branch = "main"
  ): Promise<string | null> {
    try {
      const response = await fetch(
        `${GITHUB_OAUTH_CONFIG.apiBaseUrl}/repos/${owner}/${repo}/contents/${path}?ref=${branch}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github.v3+json",
          },
        }
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      return data.sha;
    } catch (error) {
      console.error("Failed to get file SHA:", error);
      return null;
    }
  }

  /**
   * Parse owner and repo name from GitHub URL
   */
  static parseRepoUrl(repoUrl: string): { owner: string; repo: string } | null {
    try {
      // Match patterns like:
      // https://github.com/owner/repo
      // https://github.com/owner/repo.git
      const match = repoUrl.match(/github\.com[\/:]([^\/]+)\/([^\/\.]+)(\.git)?$/);
      if (!match) return null;

      return {
        owner: match[1],
        repo: match[2],
      };
    } catch (error) {
      console.error("Failed to parse repo URL:", error);
      return null;
    }
  }
}
