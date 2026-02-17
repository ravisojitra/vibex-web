'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    CheckCircle,
    MoreVertical,
    Pencil,
    Trash2,
    Unlink,
    ExternalLink,
    User,
} from 'lucide-react';
import { EditApiKeyDialog } from './edit-api-key-dialog';
import {
    removeConnectionFromProject,
    unbindIntegrationFromProject,
    disconnectIntegration,
} from '@/lib/api/connections';
import type { IntegrationDefinition } from '@vibex/types';
import type { ProjectConnection, ProjectIntegration } from '@/lib/api/connections';

interface ConnectedIntegrationCardProps {
    integration: IntegrationDefinition;
    projectId: string;
    connection?: ProjectConnection;
    oauthIntegration?: ProjectIntegration;
    onUpdate: () => void;
}

const categoryColors: Record<string, string> = {
    email: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
    payments: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
    ai: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
    communication: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
    productivity: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
    storage: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-300',
    analytics: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
};

export function ConnectedIntegrationCard({
    integration,
    projectId,
    connection,
    oauthIntegration,
    onUpdate,
}: ConnectedIntegrationCardProps) {
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const isApiKey = integration.authType === 'APIKEY';
    const isOAuth = integration.authType === 'OAUTH_MCP';

    const handleRemove = async () => {
        setIsDeleting(true);

        try {
            if (isApiKey && connection) {
                const response = await removeConnectionFromProject(
                    connection.id,
                    projectId
                );
                if (response.success) {
                    onUpdate();
                }
            } else if (isOAuth && oauthIntegration) {
                const response = await unbindIntegrationFromProject(
                    oauthIntegration.id,
                    projectId
                );
                if (response.success) {
                    onUpdate();
                }
            }
        } catch (error) {
            console.error('Failed to remove integration:', error);
        } finally {
            setIsDeleting(false);
            setDeleteDialogOpen(false);
        }
    };

    const handleDisconnect = async () => {
        if (!isOAuth || !oauthIntegration) return;

        setIsDeleting(true);

        try {
            const response = await disconnectIntegration(oauthIntegration.id);
            if (response.success) {
                onUpdate();
            }
        } catch (error) {
            console.error('Failed to disconnect integration:', error);
        } finally {
            setIsDeleting(false);
            setDeleteDialogOpen(false);
        }
    };

    const connectedAt = connection?.createdAt || oauthIntegration?.connectedAt;

    return (
        <>
            <Card className="border-green-500/50 bg-green-50/30 dark:bg-green-950/10">
                <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold truncate">{integration.name}</h3>
                                <Badge
                                    variant="secondary"
                                    className={
                                        categoryColors[integration.category] ||
                                        'bg-gray-100 text-gray-800'
                                    }
                                >
                                    {integration.category}
                                </Badge>
                                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                            </div>

                            {(oauthIntegration?.metadata?.workspaceName || oauthIntegration?.metadata?.userName) && (
                                <div className="flex items-center gap-1 mt-1 text-sm text-muted-foreground">
                                    <User className="h-3 w-3" />
                                    <span className="truncate">
                                        {oauthIntegration.metadata.workspaceName || oauthIntegration.metadata.userName}
                                    </span>
                                </div>
                            )}

                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {integration.description}
                            </p>

                            {connectedAt && (
                                <p className="text-xs text-muted-foreground mt-2">
                                    Connected{' '}
                                    {new Date(connectedAt).toLocaleDateString()}
                                </p>
                            )}
                        </div>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                    <MoreVertical className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {integration.docsUrl && (
                                    <DropdownMenuItem asChild>
                                        <a
                                            href={integration.docsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <ExternalLink className="mr-2 h-4 w-4" />
                                            View Docs
                                        </a>
                                    </DropdownMenuItem>
                                )}

                                {isApiKey && connection && (
                                    <DropdownMenuItem
                                        onClick={() => setEditDialogOpen(true)}
                                    >
                                        <Pencil className="mr-2 h-4 w-4" />
                                        Edit Credentials
                                    </DropdownMenuItem>
                                )}

                                <DropdownMenuSeparator />

                                <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => setDeleteDialogOpen(true)}
                                >
                                    {isOAuth ? (
                                        <>
                                            <Unlink className="mr-2 h-4 w-4" />
                                            Unbind from Project
                                        </>
                                    ) : (
                                        <>
                                            <Trash2 className="mr-2 h-4 w-4" />
                                            Remove Connection
                                        </>
                                    )}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </CardContent>
            </Card>

            {/* Edit Dialog for API Key connections */}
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

            {/* Delete/Unbind Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {isOAuth ? 'Unbind Integration' : 'Remove Connection'}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {isOAuth
                                ? `This will unbind ${integration.name} from this project. The integration will remain connected to your account and can be re-bound later.`
                                : `This will remove the ${integration.name} connection from this project. The API keys will be deleted and you'll need to re-enter them to reconnect.`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleRemove}
                            disabled={isDeleting}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {isDeleting ? 'Removing...' : isOAuth ? 'Unbind' : 'Remove'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
