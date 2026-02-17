import { fetcher } from "../callApi";

export interface PreviewData {
    previewUrl: string;
    sandboxId: string;
}

export interface PreviewResponse {
    success: boolean;
    data?: PreviewData;
    error?: string;
}

/**
 * Get preview URL for a project
 */
export async function getPreviewUrl(projectId: string): Promise<PreviewResponse> {
    try {
        const response = await fetcher(`/projects/${projectId}/preview`);
        return response;
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to get preview URL",
        };
    }
}

/**
 * Refresh sandbox and get updated preview URL
 */
export async function refreshPreview(projectId: string): Promise<PreviewResponse> {
    try {
        const response = await fetcher(`/projects/${projectId}/preview/refresh`, {
            method: "POST",
        });
        return response;
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to refresh preview",
        };
    }
}
