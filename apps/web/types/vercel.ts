/**
 * Vercel Deployment Types
 *
 * Type definitions for the Vercel deployment integration including:
 * - Connection management
 * - Deployment operations
 * - Status tracking
 */

export interface VercelConnectionStatus {
  connected: boolean;
  username?: string | null;
  reason?: 'token_expired' | null;
}

export interface VercelTokenResponse {
  connected: boolean;
  username: string;
}

export interface VercelDeploymentResponse {
  deploymentId: string;
  deploymentUrl: string;
  status: DeploymentStatus;
}

export interface VercelDeploymentInfo {
  hasDeployment: boolean;
  deploymentId?: string;
  deploymentUrl?: string;
  lastDeployedAt?: string;
  status: DeploymentStatus;
}

export interface DisconnectResponse {
  disconnected: boolean;
}

export type DeploymentStatus =
  | 'QUEUED'
  | 'BUILDING'
  | 'READY'
  | 'ERROR'
  | 'CANCELED'
  | 'none';

export interface VercelDeploymentState {
  // Connection
  connected: boolean;
  username: string | null;

  // Deployment info
  deploymentUrl: string | null;
  deploymentId: string | null;
  status: DeploymentStatus;
  lastDeployedAt: string | null;

  // Loading states
  isCheckingConnection: boolean;
  isDeploying: boolean;
  isSavingToken: boolean;

  // Error states
  error: string | null;
  needsToken: boolean;
}

export interface VercelAPIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  code?: string;
}

// ==========================================
// Deployment Log Streaming Types
// ==========================================

/**
 * Log level for visual styling of log entries
 */
export type DeploymentLogLevel = 'info' | 'warning' | 'error' | 'success' | 'debug';

/**
 * Individual log entry from deployment stream
 */
export interface DeploymentLogEntry {
  id: string;
  timestamp: string;
  level: DeploymentLogLevel;
  message: string;
  source?: string;
}

/**
 * SSE event types from backend
 */
export type DeploymentStreamEventType = 'log' | 'status' | 'error' | 'complete';

/**
 * SSE event structure
 */
export interface DeploymentStreamEvent {
  type: DeploymentStreamEventType;
  data: DeploymentLogEntry | DeploymentStatusUpdate | DeploymentError;
}

/**
 * Status change event data
 */
export interface DeploymentStatusUpdate {
  status: DeploymentStatus;
  deploymentUrl?: string;
  deploymentId?: string;
}

/**
 * Error event data
 */
export interface DeploymentError {
  code: string;
  message: string;
  details?: string;
}
