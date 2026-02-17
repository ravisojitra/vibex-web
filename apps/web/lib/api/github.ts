import { fetcher } from '../callApi'
import type {
    GitHubConnectionStatus,
    GitHubInstallationsResponse,
    DisconnectResponse,
    GitHubAPIResponse,
    TransferResponse
} from '@/types/github'

export const checkGitHubStatus = async (): Promise<
    GitHubAPIResponse<GitHubConnectionStatus>
> => {
    return await fetcher('/github/status')
}

export const getGitHubInstallations = async (): Promise<
    GitHubAPIResponse<GitHubInstallationsResponse>
> => {
    return await fetcher('/github/installations')
}

export const getGitHubConnectUrl = async (
    redirectTo?: string
): Promise<GitHubAPIResponse<{ url: string }>> => {
    const url = redirectTo
        ? `/github/connect?redirectTo=${encodeURIComponent(redirectTo)}`
        : '/github/connect'
    return await fetcher(url)
}

export const disconnectFromGitHub = async (): Promise<
    GitHubAPIResponse<DisconnectResponse>
> => {
    return await fetcher('/github/disconnect', { method: 'POST' })
}

export const transferRepoToUser = async (
    projectId: string,
    targetOwner: string
): Promise<GitHubAPIResponse<TransferResponse>> => {
    return await fetcher(`/github/transfer/${projectId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetOwner })
    })
}

