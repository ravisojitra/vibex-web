import { fetcher, type APIResponse } from '../callApi';

export interface Asset {
    id: string;
    filename: string;
    url: string;
    storagePath: string;
    createdAt: string;
}

/**
 * Get all assets for a project
 */
export const getProjectAssets = async (
    projectId: string
): Promise<APIResponse<{ assets: Asset[] }>> => {
    return await fetcher(`/assets/project/${projectId}`);
};

/**
 * Upload an asset for a project
 */
export const uploadAsset = async (
    projectId: string,
    formData: FormData
): Promise<APIResponse<{ asset: Asset }>> => {
    return await fetcher(`/assets/project/${projectId}`, {
        method: 'POST',
        body: formData,
        // Note: Don't set Content-Type header, let browser set it with boundary
    });
};

/**
 * Delete an asset
 */
export const deleteAsset = async (
    projectId: string,
    assetId: string
): Promise<APIResponse<{ deleted: boolean; message: string }>> => {
    return await fetcher(`/assets/project/${projectId}/${encodeURIComponent(assetId)}`, {
        method: 'DELETE',
    });
};
