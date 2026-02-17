'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
    Eye,
    EyeOff,
    Loader2,
    KeyRound,
    HelpCircle,
    ExternalLink,
    Building2,
    User,
    Trash2,
    CheckCircle2,
    X,
    AlertTriangle
} from 'lucide-react';
import { IntegrationLogo } from './integration-logo';
import { OAuthConnectButton } from './oauth-connect-button';
import { createConnection, removeConnectionFromProject, unbindIntegrationFromProject } from '@/lib/api/connections';
import type { IntegrationDefinition } from '@vibex/types';
import type { ProjectConnection, ProjectIntegration } from '@/lib/api/connections';
import { cn } from '@/lib/utils';

interface IntegrationPanelProps {
    integration: IntegrationDefinition;
    projectId: string;
    connection?: ProjectConnection;
    oauthIntegration?: ProjectIntegration;
    userOAuthIntegration?: ProjectIntegration;
    onUpdate: () => void;
    onClose: () => void;
}

export function IntegrationPanel({
    integration,
    projectId,
    connection,
    oauthIntegration,
    userOAuthIntegration,
    onUpdate,
    onClose,
}: IntegrationPanelProps) {
    // API Key Form State
    const [credentials, setCredentials] = useState<Record<string, string>>({});
    const [showValues, setShowValues] = useState<Record<string, boolean>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);

    // View State
    const [view, setView] = useState<'details' | 'confirm-disconnect'>('details');

    const isConnected = !!(connection || oauthIntegration);
    const isApiKey = integration.authType === 'APIKEY';
    const isOAuth = integration.authType === 'OAUTH_MCP' || integration.authType === 'OAUTH';
    const canBindExistingOAuth = integration.authType === 'OAUTH_MCP' && userOAuthIntegration && !oauthIntegration;

    // Reset state when integration changes
    useEffect(() => {
        setCredentials({});
        setShowValues({});
        setErrors([]);
        setView('details');
    }, [integration.id]);

    const handleApiKeySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors([]);

        // Validation logic (simplified from dialog)
        const requirements = integration.requirements || [];
        const validationErrors: string[] = [];

        for (const req of requirements) {
            if (!credentials[req.envKey]) {
                validationErrors.push(`${req.name} is required`);
            }
        }

        if (validationErrors.length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await createConnection(projectId, {
                integrationId: integration.id,
                credentials,
            });

            if (response.success) {
                setCredentials({});
                onUpdate();
            } else {
                setErrors([response.error || 'Failed to create connection']);
            }
        } catch (error) {
            setErrors(['An unexpected error occurred']);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDisconnect = async () => {
        setIsSubmitting(true);
        try {
            if (isApiKey && connection) {
                await removeConnectionFromProject(connection.id, projectId);
            } else if (isOAuth && oauthIntegration) {
                await unbindIntegrationFromProject(oauthIntegration.id, projectId);
            }
            onUpdate();
            setView('details');
        } catch (error) {
            console.error('Disconnect failed', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const toggleShowValue = (key: string) => {
        setShowValues(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div className="h-full flex flex-col bg-background border-l border-border/50 shadow-xl w-full max-w-md animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-6 border-b border-border/50 flex items-start justify-between bg-muted/10">
                <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-background shadow-sm ring-1 ring-border/50">
                        <IntegrationLogo
                            integrationId={integration.id}
                            name={integration.name}
                            size="lg"
                            className="h-10 w-10"
                        />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold tracking-tight">{integration.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            {isConnected ? (
                                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 gap-1.5 pl-1.5">
                                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Active
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-muted-foreground">
                                    Not Connected
                                </Badge>
                            )}
                        </div>
                    </div>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 -mr-2">
                    <X className="h-4 w-4" />
                </Button>
            </div>

            <ScrollArea className="flex-1">
                <div className="p-6 space-y-8">
                    {/* Description */}
                    <p className="text-muted-foreground leading-relaxed">
                        {integration.description}
                    </p>

                    {/* Content based on state */}
                    {isConnected ? (
                        <div className="space-y-6">
                            {view === 'confirm-disconnect' ? (
                                <div className="p-6 rounded-xl bg-destructive/5 border border-destructive/20 space-y-4 text-center animate-in fade-in zoom-in-95">
                                    <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
                                        <AlertTriangle className="h-6 w-6 text-destructive" />
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="font-semibold text-destructive">Disconnect Integration?</h3>
                                        <p className="text-sm text-muted-foreground">
                                            This will stop all functionality relying on this integration.
                                        </p>
                                    </div>
                                    <div className="flex gap-2 pt-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => setView('details')}
                                            className="flex-1"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            onClick={handleDisconnect}
                                            disabled={isSubmitting}
                                            className="flex-1"
                                        >
                                            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm'}
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {/* Connection Details */}
                                    <div className="space-y-3">
                                        <h3 className="text-sm font-medium text-foreground/90">Connection Details</h3>

                                        {oauthIntegration?.metadata?.workspaceName && (
                                            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                                <div>
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Workspace</p>
                                                    <p className="text-sm font-medium">{oauthIntegration.metadata.workspaceName}</p>
                                                </div>
                                            </div>
                                        )}

                                        {oauthIntegration?.metadata?.userName && (
                                            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                                                <User className="h-4 w-4 text-muted-foreground" />
                                                <div>
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Connected as</p>
                                                    <p className="text-sm font-medium">{oauthIntegration.metadata.userName}</p>
                                                </div>
                                            </div>
                                        )}

                                        {isApiKey && (
                                            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                                                <KeyRound className="h-4 w-4 text-muted-foreground" />
                                                <div>
                                                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Credentials</p>
                                                    <p className="text-sm font-medium">API Key Configured</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div className="pt-4 border-t border-border/50">
                                        <Button
                                            variant="outline"
                                            className="w-full text-destructive hover:text-destructive hover:bg-destructive/5 border-destructive/20"
                                            onClick={() => setView('confirm-disconnect')}
                                        >
                                            <Trash2 className="mr-2 h-4 w-4" />
                                            Disconnect Integration
                                        </Button>
                                    </div>
                                </>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Connect Form */}
                            <div className="space-y-4">
                                <h3 className="text-sm font-medium text-foreground/90">Setup Connection</h3>

                                {isApiKey ? (
                                    <form onSubmit={handleApiKeySubmit} className="space-y-4">
                                        {integration.requirements?.map((req) => (
                                            <div key={req.envKey} className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <Label htmlFor={req.envKey} className="text-xs font-medium text-muted-foreground">
                                                        {req.name}
                                                    </Label>
                                                    {req.helpUrl && (
                                                        <a href={req.helpUrl} target="_blank" rel="noopener" className="text-[10px] text-primary hover:underline flex items-center gap-1">
                                                            Find Key <ExternalLink className="h-2.5 w-2.5" />
                                                        </a>
                                                    )}
                                                </div>
                                                <div className="relative">
                                                    <Input
                                                        id={req.envKey}
                                                        type={showValues[req.envKey] ? 'text' : 'password'}
                                                        value={credentials[req.envKey] || ''}
                                                        onChange={(e) => setCredentials(prev => ({ ...prev, [req.envKey]: e.target.value }))}
                                                        placeholder={`Enter ${req.name}`}
                                                        className="pr-9"
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="absolute right-0 top-0 h-full px-2.5 hover:bg-transparent text-muted-foreground"
                                                        onClick={() => toggleShowValue(req.envKey)}
                                                    >
                                                        {showValues[req.envKey] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}

                                        {errors.length > 0 && (
                                            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                                                {errors.map((e, i) => <p key={i}>{e}</p>)}
                                            </div>
                                        )}

                                        <Button type="submit" className="w-full" disabled={isSubmitting}>
                                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Connect Integration'}
                                        </Button>
                                    </form>
                                ) : (
                                    <div className="space-y-4">
                                        <p className="text-sm text-muted-foreground">
                                            Connect your {integration.name} account to enable this integration.
                                        </p>

                                        {canBindExistingOAuth ? (
                                            <OAuthConnectButton
                                                integration={integration}
                                                projectId={projectId}
                                                existingIntegration={userOAuthIntegration}
                                                onSuccess={onUpdate}
                                                variant="bind"
                                                className="w-full"
                                            />
                                        ) : (
                                            <OAuthConnectButton
                                                integration={integration}
                                                projectId={projectId}
                                                onSuccess={onUpdate}
                                                className="w-full"
                                            />
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Documentation Footer */}
                    {integration.docsUrl && (
                        <div className="pt-6 mt-6 border-t border-border/50">
                            <a
                                href={integration.docsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
                            >
                                <HelpCircle className="h-4 w-4" />
                                View Documentation
                            </a>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
