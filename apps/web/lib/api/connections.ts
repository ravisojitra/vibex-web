import { fetcher, type APIResponse } from '../callApi';
import type { IntegrationMetadata } from '@vibex/types';

// ============================================================================
// Types
// ============================================================================

export interface ProjectConnection {
    id: string;
    integrationId: string;
    displayName: string | null;
    status: 'active' | 'revoked' | 'expired';
    lastValidatedAt: string | null;
    isValid: boolean | null;
    createdAt: string;
    updatedAt: string;
    integration?: {
        name: string;
        description: string;
        category: string;
        docsUrl?: string;
        requirements?: IntegrationRequirement[];
    };
}

export interface ProjectIntegration {
    id: string;
    integrationId: string;
    projectIds: string[];
    metadata: IntegrationMetadata;
    tokenExpiresAt: string | null;
    status: 'active' | 'revoked' | 'expired';
    connectedAt: string;
    integration?: {
        name: string;
        description: string;
        category: string;
        docsUrl?: string;
    };
}

export interface IntegrationRequirement {
    name: string;
    envKey: string;
    validation?: {
        prefixes?: string[];
        pattern?: string;
    };
    helpUrl?: string;
}

// ============================================================================
// API Key Connections
// ============================================================================

/**
 * Get all connections for a project
 */
export const getProjectConnections = async (
    projectId: string
): Promise<APIResponse<{ connections: ProjectConnection[] }>> => {
    return await fetcher(`/connections/project/${projectId}`);
};

/**
 * Create a new connection for a project
 */
export const createConnection = async (
    projectId: string,
    data: {
        integrationId: string;
        credentials: Record<string, string>;
    }
): Promise<APIResponse<{ connection: ProjectConnection }>> => {
    return await fetcher(`/connections/project/${projectId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
};

/**
 * Update a connection's credentials
 */
export const updateConnection = async (
    connectionId: string,
    data: {
        credentials?: Record<string, string>;
    }
): Promise<APIResponse<{ connection: ProjectConnection }>> => {
    return await fetcher(`/connections/${connectionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
};

/**
 * Remove a connection from a project
 */
export const removeConnectionFromProject = async (
    connectionId: string,
    projectId: string
): Promise<APIResponse<{ deleted: boolean; message: string }>> => {
    return await fetcher(`/connections/${connectionId}/project/${projectId}`, {
        method: 'DELETE',
    });
};

/**
 * Get a specific connection
 */
export const getConnection = async (
    connectionId: string
): Promise<APIResponse<{ connection: ProjectConnection }>> => {
    return await fetcher(`/connections/${connectionId}`);
};

/**
 * Force sync project's .env file with all connections
 */
export const syncProjectEnv = async (
    projectId: string
): Promise<APIResponse<{ synced: boolean; count?: number }>> => {
    return await fetcher(`/connections/project/${projectId}/sync`, {
        method: 'POST',
    });
};

// ============================================================================
// OAuth Integrations
// ============================================================================

/**
 * Get user's OAuth integrations
 */
export const getUserIntegrations = async (): Promise<
    APIResponse<{ integrations: ProjectIntegration[] }>
> => {
    return await fetcher('/connections/integrations/user');
};

/**
 * Get OAuth integrations for a project
 */
export const getProjectIntegrations = async (
    projectId: string
): Promise<APIResponse<{ integrations: ProjectIntegration[] }>> => {
    return await fetcher(`/connections/integrations/project/${projectId}`);
};

/**
 * Initiate OAuth flow for an integration
 */
export const initiateOAuth = async (
    integrationId: string,
    projectId?: string
): Promise<APIResponse<{ url: string; state: string }>> => {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);

    const query = params.toString() ? `?${params.toString()}` : '';
    return await fetcher(`/connections/integrations/${integrationId}/connect${query}`);
};

/**
 * Bind an OAuth integration to a project
 */
export const bindIntegrationToProject = async (
    integrationId: string,
    projectId: string
): Promise<APIResponse<{ integration: ProjectIntegration }>> => {
    return await fetcher(`/connections/integrations/${integrationId}/project/${projectId}`, {
        method: 'POST',
    });
};

/**
 * Unbind an OAuth integration from a project
 */
export const unbindIntegrationFromProject = async (
    integrationId: string,
    projectId: string
): Promise<APIResponse<{ integration: ProjectIntegration; message: string }>> => {
    return await fetcher(`/connections/integrations/${integrationId}/project/${projectId}`, {
        method: 'DELETE',
    });
};

/**
 * Disconnect/revoke an OAuth integration entirely
 */
export const disconnectIntegration = async (
    integrationId: string
): Promise<APIResponse<{ integration: ProjectIntegration; message: string }>> => {
    return await fetcher(`/connections/integrations/${integrationId}`, {
        method: 'DELETE',
    });
};
