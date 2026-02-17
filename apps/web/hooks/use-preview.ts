"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { fetcher } from "@/lib/callApi";

interface PreviewData {
    previewUrl: string;
    sandboxId: string;
}

interface UsePreviewOptions {
    projectId: string;
    enabled?: boolean;
    autoRefreshOnMount?: boolean;
}

interface UsePreviewReturn {
    previewUrl: string | null;
    sandboxId: string | null;
    isLoading: boolean;
    error: string | null;
    refreshPreview: () => Promise<void>;
    clearError: () => void;
}

export function usePreview({
    projectId,
    enabled = true,
    autoRefreshOnMount = true,
}: UsePreviewOptions): UsePreviewReturn {
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [sandboxId, setSandboxId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const isFetchingRef = useRef(false);
    const mountedRef = useRef(true);

    const fetchPreview = useCallback(async () => {
        if (!projectId || !enabled || isFetchingRef.current) return;

        isFetchingRef.current = true;
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetcher(`/projects/${projectId}/preview`);

            if (!mountedRef.current) return;

            if (response.success && response.data) {
                const data = response.data as PreviewData;
                setPreviewUrl(data.previewUrl);
                setSandboxId(data.sandboxId);
                setIsLoading(false);
            } else {
                throw new Error(response.error || "Failed to fetch preview");
            }
        } catch (err) {
            if (!mountedRef.current) return;

            const errorMessage = err instanceof Error ? err.message : "Failed to load preview";
            setError(errorMessage);
            console.error("Preview fetch error:", err);
        } finally {
            if (mountedRef.current) {
                setIsLoading(false);
                isFetchingRef.current = false;
            }
        }
    }, [projectId, enabled]);

    const refreshPreview = useCallback(async () => {
        if (!projectId || !enabled) return;

        setIsLoading(true);
        setError(null);

        try {
            // Clear current URL to force iframe reload
            setPreviewUrl(null);

            // Small delay to ensure iframe unmounts
            await new Promise(resolve => setTimeout(resolve, 100));

            const response = await fetcher(`/projects/${projectId}/preview`);

            if (!mountedRef.current) return;

            if (response.success && response.data) {
                const data = response.data as PreviewData;
                setPreviewUrl(data.previewUrl);
                setSandboxId(data.sandboxId);
            } else {
                throw new Error(response.error || "Failed to refresh preview");
            }
        } catch (err) {
            if (!mountedRef.current) return;

            const errorMessage = err instanceof Error ? err.message : "Failed to refresh preview";
            setError(errorMessage);
            console.error("Preview refresh error:", err);
        } finally {
            if (mountedRef.current) {
                setIsLoading(false);
            }
        }
    }, [projectId, enabled]);

    const clearError = useCallback(() => {
        setError(null);
    }, []);

    useEffect(() => {
        mountedRef.current = true;

        if (autoRefreshOnMount && enabled && projectId) {
            fetchPreview();
        }

        return () => {
            mountedRef.current = false;
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId]); // Only depend on projectId to avoid re-fetching

    return {
        previewUrl,
        sandboxId,
        isLoading,
        error,
        refreshPreview,
        clearError,
    };
}
