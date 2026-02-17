/**
 * GitHub Feature Module
 * Centralized exports for GitHub integration
 */

// Config
export { GITHUB_OAUTH_CONFIG } from "./config/oauth.config";
export { GITHUB_APP_CONFIG } from "./config/app.config";

// Services
export { GitHubRepositoryService } from "./services/repository.service";
export { GitHubAppService } from "./services/github-app.service";
export { CredentialProviderService } from "./services/credential-provider.service";
export { SyncService } from "./services/sync.service";
