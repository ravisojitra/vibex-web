"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  checkVercelStatus,
  saveVercelToken,
  getDeploymentStatus,
  deployWithLogsStream,
  parseSSEEvent,
} from "@/lib/api/vercel";
import type {
  VercelDeploymentState,
  DeploymentLogEntry,
  DeploymentStatusUpdate,
  DeploymentError,
} from "@/types/vercel";

/**
 * useVercelDeployment Hook
 *
 * Manages Vercel deployment state including:
 * - Connection status checking
 * - Token management
 * - Deployment and redeployment
 * - Status tracking
 */
export function useVercelDeployment(projectId: string) {
  const [state, setState] = useState<VercelDeploymentState>({
    connected: false,
    username: null,
    deploymentUrl: null,
    deploymentId: null,
    status: 'none',
    lastDeployedAt: null,
    isCheckingConnection: false,
    isDeploying: false,
    isSavingToken: false,
    error: null,
    needsToken: false,
  });

  // Log streaming state
  const [logs, setLogs] = useState<DeploymentLogEntry[]>([]);
  const [isStreamingLogs, setIsStreamingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  const streamReaderRef = useRef<{
    reader: ReadableStreamDefaultReader<Uint8Array>;
    abort: () => void;
  } | null>(null);

  /**
   * Check Vercel connection status
   */
  const checkConnection = useCallback(async () => {
    setState((prev) => ({ ...prev, isCheckingConnection: true }));

    try {
      const response = await checkVercelStatus();

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          connected: response.data!.connected,
          username: response.data!.username || null,
          isCheckingConnection: false,
          needsToken: !response.data!.connected,
        }));

        return response.data.connected;
      }

      setState((prev) => ({
        ...prev,
        connected: false,
        isCheckingConnection: false,
        needsToken: true,
      }));

      return false;
    } catch (error) {
      console.error("Failed to check Vercel status:", error);
      setState((prev) => ({
        ...prev,
        isCheckingConnection: false,
        needsToken: true,
      }));
      return false;
    }
  }, []);

  /**
   * Save Vercel Personal Access Token
   */
  const saveToken = useCallback(async (token: string) => {
    setState((prev) => ({
      ...prev,
      isSavingToken: true,
      error: null,
    }));

    try {
      const response = await saveVercelToken(token);

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          connected: response.data!.connected,
          username: response.data!.username,
          isSavingToken: false,
          needsToken: false,
        }));

        return true;
      }

      throw new Error(response.error || "Invalid token");
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to save token";

      setState((prev) => ({
        ...prev,
        isSavingToken: false,
        error: errorMessage,
      }));

      return false;
    }
  }, [projectId]);

  /**
   * Fetch deployment status for the project
   */
  const fetchDeploymentStatus = useCallback(async () => {
    if (!projectId) return null;

    try {
      const response = await getDeploymentStatus(projectId);

      if (response.success && response.data) {
        setState((prev) => ({
          ...prev,
          deploymentUrl: response.data!.deploymentUrl || null,
          deploymentId: response.data!.deploymentId || null,
          status: response.data!.status,
          lastDeployedAt: response.data!.lastDeployedAt || null,
        }));

        return response.data;
      }

      return null;
    } catch (error) {
      console.error("Failed to fetch deployment status:", error);
      return null;
    }
  }, [projectId]);

  /**
   * Stop log streaming
   */
  const stopLogStream = useCallback(() => {
    if (streamReaderRef.current) {
      streamReaderRef.current.abort();
      streamReaderRef.current = null;
    }
    setIsStreamingLogs(false);
  }, []);

  /**
   * Clear logs
   */
  const clearLogs = useCallback(() => {
    setLogs([]);
    setLogsError(null);
  }, []);

  /**
   * Start log streaming for a deployment
   */
  const startLogStream = useCallback(
    async (options?: { deploymentId?: string; isRedeploy?: boolean }) => {
      // Stop any existing stream
      stopLogStream();

      setLogs([]);
      setLogsError(null);
      setIsStreamingLogs(true);

      try {
        const stream = await deployWithLogsStream(projectId, options);
        streamReaderRef.current = stream;

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await stream.reader.read();

          if (done) {
            setIsStreamingLogs(false);
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || ''; // Keep incomplete event in buffer

          for (const eventStr of events) {
            if (!eventStr.trim()) continue;

            const event = parseSSEEvent(eventStr);
            if (!event) continue;

            switch (event.type) {
              case 'log':
                setLogs((prev) => [...prev, event.data as DeploymentLogEntry]);
                break;

              case 'status':
                const statusUpdate = event.data as DeploymentStatusUpdate;
                setState((prev) => ({
                  ...prev,
                  status: statusUpdate.status,
                  deploymentUrl: statusUpdate.deploymentUrl || prev.deploymentUrl,
                  deploymentId: statusUpdate.deploymentId || prev.deploymentId,
                  lastDeployedAt: new Date().toISOString(),
                }));
                break;

              case 'error':
                const errorData = event.data as DeploymentError;
                setLogsError(errorData.message);
                setState((prev) => ({
                  ...prev,
                  status: 'ERROR',
                  error: errorData.message,
                  isDeploying: false,
                }));
                break;

              case 'complete':
                setIsStreamingLogs(false);
                const completeData = event.data as DeploymentStatusUpdate;
                setState((prev) => ({
                  ...prev,
                  status: completeData.status || 'READY',
                  deploymentUrl: completeData.deploymentUrl || prev.deploymentUrl,
                  isDeploying: false,
                }));
                break;
            }
          }
        }
      } catch (error) {
        setIsStreamingLogs(false);
        const errorMessage =
          error instanceof Error ? error.message : 'Stream connection failed';
        setLogsError(errorMessage);
        setState((prev) => ({
          ...prev,
          isDeploying: false,
          status: 'ERROR',
          error: errorMessage,
        }));
      }
    },
    [projectId, stopLogStream]
  );

  /**
   * Deploy with log streaming
   */
  const deployWithLogs = useCallback(async () => {
    if (!projectId) {
      setState((prev) => ({
        ...prev,
        error: 'Project ID is required',
      }));
      return null;
    }

    setState((prev) => ({
      ...prev,
      isDeploying: true,
      error: null,
      status: 'BUILDING',
    }));

    // Start streaming - this will handle deployment initiation
    await startLogStream({ isRedeploy: false });

    return state.deploymentId;
  }, [projectId, startLogStream, state.deploymentId]);

  /**
   * Redeploy with log streaming
   */
  const redeployWithLogs = useCallback(async () => {
    if (!projectId) {
      setState((prev) => ({
        ...prev,
        error: 'Project ID is required',
      }));
      return null;
    }

    setState((prev) => ({
      ...prev,
      isDeploying: true,
      error: null,
      status: 'BUILDING',
    }));

    // Start streaming with redeploy flag
    await startLogStream({ isRedeploy: true });

    return state.deploymentId;
  }, [projectId, startLogStream, state.deploymentId]);


  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  /**
   * Reset token requirement state
   */
  const resetTokenRequirement = useCallback(() => {
    setState((prev) => ({ ...prev, needsToken: false }));
  }, []);

  // Check connection status and fetch deployment info on mount
  // useEffect(() => {
  //   checkConnection();
  //   fetchDeploymentStatus();
  // }, [checkConnection, fetchDeploymentStatus]);

  // Cleanup streaming on unmount
  useEffect(() => {
    return () => {
      stopLogStream();
    };
  }, [stopLogStream]);

  // Computed log properties
  const hasLogErrors = logs.some((l) => l.level === 'error');
  const firstErrorIndex = logs.findIndex((l) => l.level === 'error');

  return {
    ...state,
    // Log streaming state
    logs,
    isStreamingLogs,
    logsError,
    hasLogErrors,
    firstErrorIndex: firstErrorIndex >= 0 ? firstErrorIndex : null,
    // Methods
    checkConnection,
    saveToken,
    fetchDeploymentStatus,
    clearError,
    resetTokenRequirement,
    // Log streaming methods
    deployWithLogs,
    redeployWithLogs,
    stopLogStream,
    clearLogs,
  };
}
