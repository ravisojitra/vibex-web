"use client";

import { useState, useEffect, useCallback } from "react";
import {
  checkGitHubStatus,
  disconnectFromGitHub,
  getGitHubConnectUrl,
  getGitHubInstallations,
  transferRepoToUser
} from "@/lib/api/github";
import type {
  GitHubConnectionState,
} from "@/types/github";

/**
 * useGitHubConnection Hook
 *
 * Manages GitHub connection state including:
 * - Connection status checking
 * - OAuth flow initiation
 * - Installation (organization) management
 * - Disconnection
 */
export function useGitHubConnection(projectId: string) {
  const [state, setState] = useState<GitHubConnectionState>({
    connected: false,
    username: null,
    installationId: null,
    installations: [],
    selectedOrganization: null,
    isConnecting: false,
    isLoadingInstallations: false,
    isDisconnecting: false,
    connectionError: null,

    isTransferring: false,
    transferError: null,
    repoUrl: null,
    gitOwner: null,
    transferred: false,
    transferredAt: null,
  });

  /**
   * Load GitHub installations (user account + organizations)
   */
  const loadInstallations = useCallback(async () => {
    setState((prev) => ({ ...prev, isLoadingInstallations: true }));

    try {
      const response = await getGitHubInstallations();

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          installations: response.data!.installations || [],
          isLoadingInstallations: false,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          installations: [],
          isLoadingInstallations: false,
        }));
      }
    } catch (error) {
      console.error("Failed to load installations:", error);
      setState((prev) => ({
        ...prev,
        installations: [],
        isLoadingInstallations: false,
      }));
    }
  }, []);

  /**
   * Check GitHub connection status
   */
  const checkConnectionStatus = useCallback(async () => {
    try {
      const response = await checkGitHubStatus();

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          connected: response.data!.connected,
          username: response.data!.username,
          installationId: response.data!.installationId,
        }));

        // Load installations if connected
        if (response.data.connected) {
          await loadInstallations();
        }
      }
    } catch (error) {
      console.error("Failed to check GitHub status:", error);
      setState((prev) => ({
        ...prev,
        connectionError: "Failed to check GitHub connection status",
      }));
    }
  }, [loadInstallations]);

  /**
   * Initiate GitHub OAuth connection
   */
  const connectGitHub = useCallback(async (redirectTo?: string) => {
    setState((prev) => ({
      ...prev,
      isConnecting: true,
      connectionError: null,
    }));

    try {
      const response = await getGitHubConnectUrl(redirectTo);

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          isConnecting: false,
        }));
        // Open GitHub OAuth in a new tab
        window.open(response.data.url, "_blank", "noopener,noreferrer");
      } else {
        throw new Error(response.error || "Failed to get OAuth URL");
      }
    } catch (error) {
      console.error("Failed to initiate GitHub connection:", error);
      setState((prev) => ({
        ...prev,
        isConnecting: false,
        connectionError:
          error instanceof Error
            ? error.message
            : "Failed to connect to GitHub",
      }));
    }
  }, []);

  /**
   * Disconnect GitHub account
   */
  const disconnectGitHub = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      isDisconnecting: true,
      connectionError: null,
    }));

    try {
      const response = await disconnectFromGitHub();

      if (response.success) {
        setState((prev) => ({
          ...prev,
          connected: false,
          username: null,
          installationId: null,
          installations: [],
          selectedOrganization: null,
          isDisconnecting: false,
        }));

        return response.data;
      } else {
        throw new Error(response.error || "Failed to disconnect");
      }
    } catch (error) {
      console.error("Failed to disconnect GitHub:", error);
      setState((prev) => ({
        ...prev,
        isDisconnecting: false,
        connectionError:
          error instanceof Error
            ? error.message
            : "Failed to disconnect from GitHub",
      }));
      throw error;
    }
  }, []);

  /**
   * Set selected organization for transfer
   */
  const setSelectedOrganization = useCallback((org: string) => {
    setState((prev) => ({ ...prev, selectedOrganization: org }));
  }, []);

  /**
   * Clear errors
   */
  const clearErrors = useCallback(() => {
    setState((prev) => ({
      ...prev,
      connectionError: null,
      transferError: null,
    }));
  }, []);

  /**
   * Transfer repository to user's GitHub account
   */
  const transferToUser = useCallback(
    async (targetOwner: string) => {
      if (!projectId) {
        throw new Error("Project ID is required");
      }

      setState((prev) => ({ ...prev, isTransferring: true, transferError: null }));

      try {
        const response = await transferRepoToUser(projectId, targetOwner);

        if (response.success && response.data) {
          setState((prev) => ({
            ...prev,
            repoUrl: response.data!.repoUrl,
            gitOwner: "user",
            transferred: true,
            transferredAt: new Date().toISOString(),
            isTransferring: false,
          }));

          return response.data;
        } else {
          throw new Error(response.error || "Transfer failed");
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to transfer repository";
        setState((prev) => ({
          ...prev,
          isTransferring: false,
          transferError: errorMessage,
        }));
        throw error;
      }
    },
    [projectId]
  );

  // Check connection status on mount
  useEffect(() => {
    checkConnectionStatus();
  }, [checkConnectionStatus]);

  return {
    ...state,
    connectGitHub,
    disconnectGitHub,
    loadInstallations,
    checkConnectionStatus,
    setSelectedOrganization,
    clearErrors,
    transferToUser
  };
}
