'use client';

import { useState, useEffect, useCallback } from 'react';
import {
    getProjectConnections,
    getProjectIntegrations,
    getUserIntegrations,
    type ProjectConnection,
    type ProjectIntegration,
} from '@/lib/api/connections';

interface UseIntegrationsState {
    // Project-bound connections/integrations
    projectConnections: ProjectConnection[];
    projectOAuthIntegrations: ProjectIntegration[];

    // User's OAuth integrations (for binding to projects)
    userOAuthIntegrations: ProjectIntegration[];

    // Loading states
    isLoading: boolean;
    isLoadingConnections: boolean;
    isLoadingIntegrations: boolean;

    // Error state
    error: string | null;
}

interface UseIntegrationsReturn extends UseIntegrationsState {
    refetch: () => Promise<void>;
    refetchConnections: () => Promise<void>;
    refetchIntegrations: () => Promise<void>;

    // Computed helpers
    isConnected: (integrationId: string) => boolean;
    getConnectionForIntegration: (integrationId: string) => ProjectConnection | undefined;
    getOAuthIntegrationForProject: (integrationId: string) => ProjectIntegration | undefined;
    getUserOAuthIntegration: (integrationId: string) => ProjectIntegration | undefined;
}

export function useIntegrations(projectId: string | undefined): UseIntegrationsReturn {
    const [state, setState] = useState<UseIntegrationsState>({
        projectConnections: [],
        projectOAuthIntegrations: [],
        userOAuthIntegrations: [],
        isLoading: true,
        isLoadingConnections: false,
        isLoadingIntegrations: false,
        error: null,
    });

    // Fetch project connections
    const fetchConnections = useCallback(async () => {
        if (!projectId) return;

        setState((prev) => ({ ...prev, isLoadingConnections: true }));

        try {
            const res = await getProjectConnections(projectId);
            setState((prev) => ({
                ...prev,
                projectConnections: res.success ? res.data?.connections || [] : [],
                isLoadingConnections: false,
            }));
        } catch (err) {
            console.error('Failed to fetch project connections:', err);
            setState((prev) => ({
                ...prev,
                isLoadingConnections: false,
                error: err instanceof Error ? err.message : 'Failed to fetch connections',
            }));
        }
    }, [projectId]);

    // Fetch OAuth integrations
    const fetchIntegrations = useCallback(async () => {
        if (!projectId) return;

        setState((prev) => ({ ...prev, isLoadingIntegrations: true }));

        try {
            const [projectRes, userRes] = await Promise.all([
                getProjectIntegrations(projectId),
                getUserIntegrations(),
            ]);

            setState((prev) => ({
                ...prev,
                projectOAuthIntegrations: projectRes.success ? projectRes.data?.integrations || [] : [],
                userOAuthIntegrations: userRes.success ? userRes.data?.integrations || [] : [],
                isLoadingIntegrations: false,
            }));
        } catch (err) {
            console.error('Failed to fetch OAuth integrations:', err);
            setState((prev) => ({
                ...prev,
                isLoadingIntegrations: false,
                error: err instanceof Error ? err.message : 'Failed to fetch integrations',
            }));
        }
    }, [projectId]);

    // Refetch all data
    const refetch = useCallback(async () => {
        setState((prev) => ({ ...prev, isLoading: true, error: null }));
        await Promise.all([fetchConnections(), fetchIntegrations()]);
        setState((prev) => ({ ...prev, isLoading: false }));
    }, [fetchConnections, fetchIntegrations]);

    // Initial fetch
    useEffect(() => {
        refetch();
    }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Check if an integration is connected to the current project
    const isConnected = useCallback(
        (integrationId: string): boolean => {
            // Check API key connections
            const hasConnection = state.projectConnections.some(
                (c) => c.integrationId === integrationId && c.status === 'active'
            );
            if (hasConnection) return true;

            // Check OAuth integrations
            const hasOAuth = state.projectOAuthIntegrations.some(
                (i) => i.integrationId === integrationId && i.status === 'active'
            );
            return hasOAuth;
        },
        [state.projectConnections, state.projectOAuthIntegrations]
    );

    // Get API key connection for an integration
    const getConnectionForIntegration = useCallback(
        (integrationId: string): ProjectConnection | undefined => {
            return state.projectConnections.find(
                (c) => c.integrationId === integrationId && c.status === 'active'
            );
        },
        [state.projectConnections]
    );

    // Get OAuth integration bound to project
    const getOAuthIntegrationForProject = useCallback(
        (integrationId: string): ProjectIntegration | undefined => {
            return state.projectOAuthIntegrations.find(
                (i) => i.integrationId === integrationId && i.status === 'active'
            );
        },
        [state.projectOAuthIntegrations]
    );

    // Get user's OAuth integration (for binding to project)
    const getUserOAuthIntegration = useCallback(
        (integrationId: string): ProjectIntegration | undefined => {
            return state.userOAuthIntegrations.find(
                (i) => i.integrationId === integrationId && i.status === 'active'
            );
        },
        [state.userOAuthIntegrations]
    );

    return {
        ...state,
        refetch,
        refetchConnections: fetchConnections,
        refetchIntegrations: fetchIntegrations,
        isConnected,
        getConnectionForIntegration,
        getOAuthIntegrationForProject,
        getUserOAuthIntegration,
    };
}
