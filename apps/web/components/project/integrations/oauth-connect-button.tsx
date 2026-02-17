'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, Link2 } from 'lucide-react';
import { initiateOAuth, bindIntegrationToProject } from '@/lib/api/connections';
import type { IntegrationDefinition } from '@vibex/types';
import type { ProjectIntegration } from '@/lib/api/connections';
import { cn } from '@/lib/utils';

interface OAuthConnectButtonProps {
    integration: IntegrationDefinition;
    projectId: string;
    onSuccess: () => void;
    existingIntegration?: ProjectIntegration;
    variant?: 'connect' | 'bind';
    children?: React.ReactNode;
    className?: string;
}

export function OAuthConnectButton({
    integration,
    projectId,
    onSuccess,
    existingIntegration,
    variant = 'connect',
    children,
    className,
}: OAuthConnectButtonProps) {
    const [isLoading, setIsLoading] = useState(false);

    const handleConnect = async () => {
        setIsLoading(true);

        try {
            const response = await initiateOAuth(integration.id, projectId);

            if (!response.success || !response.data) {
                console.error('Failed to initiate OAuth:', response.error);
                setIsLoading(false);
                return;
            }

            const { url, state } = response.data;

            // Open OAuth popup
            const width = 600;
            const height = 700;
            const left = window.screenX + (window.outerWidth - width) / 2;
            const top = window.screenY + (window.outerHeight - height) / 2;

            const popup = window.open(
                url,
                'oauth-popup',
                `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no`
            );

            // Listen for OAuth completion via localStorage
            const storageKey = `oauth_result_${state}`;

            const checkCompletion = () => {
                const result = localStorage.getItem(storageKey);
                if (result) {
                    localStorage.removeItem(storageKey);
                    const parsed = JSON.parse(result);

                    if (parsed.success) {
                        onSuccess();
                    } else {
                        console.error('OAuth failed:', parsed.error);
                    }

                    setIsLoading(false);
                    return true;
                }
                return false;
            };

            // Poll for completion
            const pollInterval = setInterval(() => {
                if (checkCompletion() || popup?.closed) {
                    clearInterval(pollInterval);
                    if (!checkCompletion()) {
                        setIsLoading(false);
                    }
                }
            }, 500);

            // Cleanup after timeout
            setTimeout(() => {
                clearInterval(pollInterval);
                setIsLoading(false);
            }, 120000); // 2 minute timeout
        } catch (error) {
            console.error('OAuth error:', error);
            setIsLoading(false);
        }
    };

    const handleBind = async () => {
        if (!existingIntegration) return;

        setIsLoading(true);

        try {
            const response = await bindIntegrationToProject(
                existingIntegration.integrationId,
                projectId
            );

            if (response.success) {
                onSuccess();
            } else {
                console.error('Failed to bind integration:', response.error);
            }
        } catch (error) {
            console.error('Bind error:', error);
        } finally {
            setIsLoading(false);
        }
    };

    if (variant === 'bind' && existingIntegration) {
        return (
            <Button
                size="sm"
                variant="outline"
                onClick={handleBind}
                disabled={isLoading}
                className={cn("h-8 px-3", className)}
            >
                {isLoading ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : !children && (
                    <Link2 className="mr-1.5 h-3.5 w-3.5" />
                )}
                {children || 'Use Existing'}
            </Button>
        );
    }

    return (
        <Button
            size="sm"
            onClick={handleConnect}
            disabled={isLoading}
            className={cn("h-8 px-3 bg-primary hover:bg-primary/90", className)}
        >
            {isLoading ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : !children && (
                <Plus className="mr-1.5 h-3.5 w-3.5" />
            )}
            {children || 'Connect'}
        </Button>
    );
}
