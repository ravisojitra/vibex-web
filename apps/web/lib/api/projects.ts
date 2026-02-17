import { ChatMessage, VisibilityType } from "@/types/chat";
import { fetcher } from "../callApi";

export async function createProject({
    projectId,
    visibilityType,
    platformId,
    message,
}: {
    projectId: string;
    visibilityType: VisibilityType;
    platformId: string;
    message: ChatMessage;
}) {
    return await fetcher(`/projects`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            id: projectId,
            selectedVisibilityType: visibilityType,
            selectedPlatform: platformId,
            message,
        }),
    });
}

export async function saveProjectFile({
    projectId,
    filePath,
    content,
}: {
    projectId: string;
    filePath: string;
    content: string;
}) {
    return await fetcher(`/files/${projectId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            filePath,
            content,
        }),
    });
}

export async function saveProjectEnvironmentVariables({
    projectId,
    environmentVariables,
}: {
    projectId: string;
    environmentVariables: Record<string, string>;
}) {
    return await fetcher(`/projects/${projectId}/environment-variables`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ environmentVariables }),
    });
}

export async function downloadProjectCodebase(projectId: string): Promise<Blob> {

    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/files/download/${projectId}`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
    });

    if (!response.ok) {
        if (response.status === 401) {
            if (typeof window !== 'undefined' && !['/signin', '/signup', '/'].includes(window.location.pathname)) {
                window.location.href = '/signin';
            }
            throw new Error('Unauthorized');
        }
        try {
            const error = await response.json();
            throw new Error(error.cause || 'Failed to download project codebase');
        } catch (e) {
            throw new Error('Failed to download project codebase');
        }
    }

    return await response.blob();
}