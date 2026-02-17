/**
 * GitHub Integration Types
 *
 * Type definitions for the complete GitHub integration flow including:
 * - Connection management
 * - Repository transfer
 * - Sync operations
 * - Installations (organizations)
 */

export interface GitHubConnectionStatus {
  connected: boolean;
  username: string | null;
  installationId: string | null;
}

export interface GitHubAccount {
  login: string;
  type: 'User' | 'Organization';
  avatarUrl: string;
}

export interface GitHubInstallation {
  id: number;
  account: GitHubAccount;
  repositorySelection: 'all' | 'selected';
  permissions: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface GitHubInstallationsResponse {
  connected: boolean;
  username: string | null;
  installations: GitHubInstallation[];
  totalCount: number;
}

export interface GitHubCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface ProjectSyncStatus {
  inSync: boolean;
  behind: number;
  ahead: number;
  lastSyncedAt: string | null;
  lastSyncedCommitSha: string | null;
  repoUrl: string | null;
  gitOwner: 'admin' | 'user' | null;
  latestCommits: GitHubCommit[];
}

export interface TransferResponse {
  repoUrl: string;
  repoOwner: 'user' | 'admin';
  message: string;
  alreadyTransferred: boolean;
}

export interface TransferStatusResponse {
  transferred: boolean;
  gitOwner: 'user' | 'admin';
  adminRepoUrl: string | null;
  userRepoUrl: string | null;
  transferredAt: string | null;
}

export interface DisconnectResponse {
  message: string;
  projectsTransferred: number;
  projectsFailed: number;
  details: Array<{
    projectId: string;
    projectName: string;
    success: boolean;
    message: string;
  }>;
}

export interface PushResponse {
  commitSha: string;
  repoUrl: string;
}

export interface PullResponse {
  repoUrl: string;
}

export interface AutoSyncResponse {
  synced: boolean;
  pulled: boolean;
}

export interface GitHubConnectionState {
  // Connection
  connected: boolean;
  username: string | null;
  installationId: string | null;

  // Installations
  installations: GitHubInstallation[];
  selectedOrganization: string | null;

  // Loading states
  isConnecting: boolean;
  isLoadingInstallations: boolean;
  isTransferring: boolean;
  isDisconnecting: boolean;

  // Errors
  connectionError: string | null;
  transferError: string | null;

  // Repository info
  repoUrl: string | null;
  gitOwner: 'user' | 'admin' | null;
  transferred: boolean;
  transferredAt: string | null;
}

export interface GitHubAPIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
