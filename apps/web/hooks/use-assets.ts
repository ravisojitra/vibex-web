'use client';

import { useQuery } from '@tanstack/react-query';
import { getProjectAssets, type Asset } from '@/lib/api/assets';

export function useAssets(projectId: string | undefined) {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['assets', projectId],
        queryFn: () => getProjectAssets(projectId!),
        enabled: !!projectId,
        retry: false,
    });

    return {
        assets: (data?.data?.assets || []) as Asset[],
        isLoading,
        error,
        refetch,
    };
}
