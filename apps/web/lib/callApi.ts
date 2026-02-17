import { ChatSDKError, ErrorCode } from "./errors";

async function getCookiesForServerSide() {
    try {
        const { cookies } = await import("next/headers");
        const cookieStore = await cookies();
        return cookieStore.toString();
    } catch {
        return undefined;
    }
}

export interface APIResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    cause?: string;
}

export const fetcher = async (
    url: RequestInfo | URL,
    init?: RequestInit
) => {
    const isServer = typeof window === "undefined";
    const headers = new Headers(init?.headers);

    if (isServer) {
        const cookieHeader = await getCookiesForServerSide();
        if (cookieHeader) {
            headers.set('Cookie', cookieHeader);
        }
    }

    try {
        const fullUrl = typeof url === 'string' && url.startsWith('http')
            ? url
            : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${url}`;

        const response = await fetch(fullUrl, {
            ...init,
            headers,
            credentials: isServer ? undefined : "include",
            cache: 'no-store',
        });


        if (!response.ok) {
            if (response.status === 401) {
                if (typeof window !== 'undefined' && !['/signin', '/signup', '/'].includes(window.location.pathname)) {
                    window.location.href = '/signin';
                }
                throw new ChatSDKError('unauthorized:auth', 'Redirecting to signin');
            }

            // Handle 402 Payment Required (insufficient tokens)
            if (response.status === 402) {
                const errorData = await response.json();
                if (errorData.code === 'INSUFFICIENT_TOKENS') {
                    const error = new ChatSDKError('payment_required:chat', errorData.message);
                    // Attach additional data for the UI
                    (error as ChatSDKError & { tokenData?: { currentBalance: number; requiredTokens: number } }).tokenData = {
                        currentBalance: errorData.currentBalance,
                        requiredTokens: errorData.requiredTokens,
                    };
                    throw error;
                }
            }

            const { code, cause } = await response.json();
            throw new ChatSDKError(code as ErrorCode, cause);
        }

        // For streaming responses, return the raw response
        const contentType = response.headers.get('content-type');
        if (contentType && (contentType.includes('stream') || contentType.includes('text/event-stream'))) {
            return response;
        }

        const res = await response.json();
        return res;
    } catch (error: unknown) {
        if (error instanceof Error) {
            if (error.name === 'AbortError') {
                throw new ChatSDKError('offline:api', 'Request timeout - server not responding');
            }
            const errorWithCause = error as Error & { cause?: { code?: string }; code?: string };
            if (errorWithCause.cause?.code === 'UND_ERR_CONNECT_TIMEOUT') {
                throw new ChatSDKError('offline:api', 'Connection timeout - cannot reach server');
            }
            if (errorWithCause.code === 'ECONNREFUSED') {
                throw new ChatSDKError('offline:api', 'Server is not running or unreachable');
            }
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
                throw new ChatSDKError('offline:chat');
            }
        }
        throw error;
    }
};