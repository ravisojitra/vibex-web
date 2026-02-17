import { fetcher } from '../callApi';
import type {
  VercelConnectionStatus,
  VercelTokenResponse,
  VercelDeploymentResponse,
  VercelDeploymentInfo,
  DisconnectResponse,
  VercelAPIResponse,
  DeploymentStreamEvent,
  DeploymentStreamEventType,
} from '@/types/vercel';

/**
 * Check if user has connected their Vercel account
 */
export const checkVercelStatus = async (): Promise<
  VercelAPIResponse<VercelConnectionStatus>
> => {
  return await fetcher('/vercel/status');
};

/**
 * Save user's Vercel Personal Access Token
 */
export const saveVercelToken = async (
  token: string
): Promise<VercelAPIResponse<VercelTokenResponse>> => {
  return await fetcher('/vercel/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
};

/**
 * Get deployment status for a project
 */
export const getDeploymentStatus = async (
  projectId: string
): Promise<VercelAPIResponse<VercelDeploymentInfo>> => {
  return await fetcher(`/vercel/deployment/${projectId}`);
};

/**
 * Disconnect Vercel account
 */
export const disconnectVercel = async (): Promise<
  VercelAPIResponse<DisconnectResponse>
> => {
  return await fetcher('/vercel/token', {
    method: 'DELETE',
  });
};

/**
 * Deploy project and stream logs via SSE
 * Returns an object with the reader and abort controller for streaming
 */
export const deployWithLogsStream = async (
  projectId: string,
  options?: { deploymentId?: string; isRedeploy?: boolean }
): Promise<{
  reader: ReadableStreamDefaultReader<Uint8Array>;
  abort: () => void;
}> => {
  const queryParams = options?.deploymentId
    ? `?deploymentId=${options.deploymentId}`
    : '';

  const endpoint = options?.isRedeploy
    ? `/vercel/redeploy/${projectId}${queryParams}`
    : `/vercel/deploy/${projectId}${queryParams}`;

  const response = await fetcher(endpoint, {
    method: 'POST',
  });

  // fetcher returns raw Response for streaming content-types
  if (!response.body) {
    throw new Error('No response body for streaming');
  }

  const reader = response.body.getReader();

  return {
    reader,
    abort: () => {
      reader.cancel();
    },
  };
};

/**
 * Parse SSE data from text chunk
 * SSE format: "event: <type>\ndata: <json>\n\n"
 */
export const parseSSEEvent = (chunk: string): DeploymentStreamEvent | null => {
  const lines = chunk.split('\n');
  let eventType: DeploymentStreamEventType = 'log';
  let data = '';

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventType = line.slice(6).trim() as DeploymentStreamEventType;
    } else if (line.startsWith('data:')) {
      data = line.slice(5).trim();
    }
  }

  if (!data) return null;

  try {
    return {
      type: eventType,
      data: JSON.parse(data),
    };
  } catch {
    return null;
  }
};
