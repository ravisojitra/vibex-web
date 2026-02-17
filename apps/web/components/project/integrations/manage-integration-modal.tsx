'use client';

import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Calendar,
    ExternalLink,
    Loader2,
    Pencil,
    Trash2,
    User,
    Building2,
    ArrowLeft,
    AlertTriangle,
} from 'lucide-react';
import { EditApiKeyDialog } from './edit-api-key-dialog';
import { IntegrationLogo } from './integration-logo';
import {
    removeConnectionFromProject,
    unbindIntegrationFromProject,
} from '@/lib/api/connections';
import type { IntegrationDefinition } from '@vibex/types';
import type { ProjectConnection, ProjectIntegration } from '@/lib/api/connections';

interface ManageIntegrationModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    integration: IntegrationDefinition;
    projectId: string;
    connection?: ProjectConnection;
    oauthIntegration?: ProjectIntegration;
    onUpdate: () => void;
}

type ModalView = 'manage' | 'confirm-disconnect';

export function ManageIntegrationModal({
    open,
    onOpenChange,
    integration,
    projectId,
    connection,
    oauthIntegration,
    onUpdate,
}: ManageIntegrationModalProps) {
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [view, setView] = useState<ModalView>('manage');
    const [isDeleting, setIsDeleting] = useState(false);

    const isApiKey = integration.authType === 'APIKEY';
    const isOAuth = integration.authType === 'OAUTH_MCP';

    const connectedAt = connection?.createdAt || oauthIntegration?.connectedAt;

    const handleRemove = async () => {
        setIsDeleting(true);

        try {
            if (isApiKey && connection) {
                const response = await removeConnectionFromProject(connection.id, projectId);
                if (response.success) {
                    onUpdate();
                    handleClose();
                } else {
                    console.error('Failed to remove connection:', response.error);
                }
            } else if (isOAuth && oauthIntegration) {
                const response = await unbindIntegrationFromProject(oauthIntegration.id, projectId);
                if (response.success) {
                    onUpdate();
                    handleClose();
                } else {
                    console.error('Failed to unbind integration:', response.error);
                }
            }
        } catch (error) {
            console.error('Failed to disconnect integration:', error);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleClose = () => {
        setView('manage');
        onOpenChange(false);
    };

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            setView('manage');
        }
        onOpenChange(open);
    };

    return (
        <>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden border-none shadow-2xl">
                    {view === 'manage' ? (
                        <>
                            {/* Header */}
                            <div className="bg-gradient-to-b from-muted/50 to-background p-6 pb-2 text-center border-b border-border/50">
                                <div className="mx-auto mb-4 p-3 rounded-2xl bg-background shadow-sm ring-1 ring-border/50 w-fit">
                                    <IntegrationLogo
                                        integrationId={integration.id}
                                        name={integration.name}
                                        size="lg"
                                        className="h-10 w-10"
                                    />
                                </div>
                                <DialogTitle className="text-xl font-semibold mb-1">
                                    {integration.name}
                                </DialogTitle>
                                <DialogDescription className="text-muted-foreground/80">
                                    Manage your integration settings
                                </DialogDescription>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Connection Status */}
                                <div className="flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border/50">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">Status</p>
                                            <p className="text-xs text-muted-foreground">Active Connection</p>
                                        </div>
                                    </div>
                                    <Badge variant="outline" className="bg-emerald-500/5 text-emerald-600 border-emerald-500/20 px-3 py-1">
                                        Connected
                                    </Badge>
                                </div>

                                {/* Connection Details */}
                                <div className="space-y-3">
                                    {/* OAuth-specific: Workspace/User info */}
                                    {oauthIntegration?.metadata?.workspaceName && (
                                        <div className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border/50 shadow-sm">
                                            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                                <Building2 className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Workspace</p>
                                                <p className="text-sm font-medium text-foreground">
                                                    {oauthIntegration.metadata.workspaceName}
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {oauthIntegration?.metadata?.userName && (
                                        <div className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border/50 shadow-sm">
                                            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                                <User className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Connected as</p>
                                                <p className="text-sm font-medium text-foreground">
                                                    {oauthIntegration.metadata.userName}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Documentation Link */}
                                {integration.docsUrl && (
                                    <a
                                        href={integration.docsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all group"
                                    >
                                        <ExternalLink className="h-4 w-4 group-hover:scale-110 transition-transform" />
                                        View Documentation
                                    </a>
                                )}
                            </div>

                            <DialogFooter className="p-6 pt-0 gap-3 sm:gap-0 bg-muted/10">
                                {/* Edit Credentials (API Key only) */}
                                {isApiKey && connection && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setEditDialogOpen(true)}
                                        className="w-full sm:w-auto border-border/50"
                                    >
                                        <Pencil className="mr-2 h-4 w-4" />
                                        Edit Credentials
                                    </Button>
                                )}

                                {/* Disconnect Button */}
                                <Button
                                    variant="ghost"
                                    onClick={() => setView('confirm-disconnect')}
                                    className="w-full sm:w-auto text-destructive hover:text-destructive hover:bg-destructive/10"
                                >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    {isOAuth ? 'Unbind' : 'Disconnect'}
                                </Button>
                            </DialogFooter>
                        </>
                    ) : (
                        <>
                            <div className="p-8 text-center space-y-6">
                                <div className="mx-auto h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
                                    <AlertTriangle className="h-8 w-8 text-destructive" />
                                </div>

                                <div className="space-y-2">
                                    <DialogTitle className="text-xl font-semibold">
                                        {isOAuth ? 'Unbind Integration?' : 'Remove Connection?'}
                                    </DialogTitle>
                                    <DialogDescription className="text-muted-foreground max-w-[280px] mx-auto">
                                        {isOAuth
                                            ? `This will unbind ${integration.name} from this project. You can re-bind it later.`
                                            : `This will permanently remove the ${integration.name} connection and delete stored keys.`}
                                    </DialogDescription>
                                </div>

                                <div className="flex flex-col gap-3 pt-2">
                                    <Button
                                        variant="destructive"
                                        onClick={handleRemove}
                                        disabled={isDeleting}
                                        className="w-full h-10 font-medium"
                                    >
                                        {isDeleting ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                {isOAuth ? 'Unbinding...' : 'Removing...'}
                                            </>
                                        ) : (
                                            <>
                                                {isOAuth ? 'Yes, Unbind' : 'Yes, Remove Connection'}
                                            </>
                                        )}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => setView('manage')}
                                        disabled={isDeleting}
                                        className="w-full h-10"
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Edit API Key Dialog */}
            {isApiKey && connection && (
                <EditApiKeyDialog
                    open={editDialogOpen}
                    onOpenChange={setEditDialogOpen}
                    integration={integration}
                    connectionId={connection.id}
                    onSuccess={() => {
                        setEditDialogOpen(false);
                        onUpdate();
                    }}
                />
            )}
        </>
    );
}
