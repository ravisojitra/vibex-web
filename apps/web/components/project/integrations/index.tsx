'use client';

import { useState, useMemo } from 'react';
import { useProjectStore } from '@/stores/project-store';
import { useIntegrations } from '@/hooks/use-integrations';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { IntegrationCard } from './integration-card';
import { IntegrationPanel } from './integration-panel';
import { INTEGRATION_REGISTRY } from '@vibex/constants';
import { Rocket, Grid } from 'lucide-react';

export function Integrations() {
    const { project } = useProjectStore();
    const [selectedIntegrationId, setSelectedIntegrationId] = useState<string | null>(null);

    const {
        projectConnections,
        projectOAuthIntegrations,
        isLoading,
        refetch,
        isConnected,
        getConnectionForIntegration,
        getOAuthIntegrationForProject,
        getUserOAuthIntegration,
    } = useIntegrations(project?.id);

    // Create a set of connected integration IDs for quick lookup
    const connectedIntegrationIds = useMemo(() => {
        const ids = new Set<string>();
        projectConnections.forEach((c) => ids.add(c.integrationId));
        projectOAuthIntegrations.forEach((i) => ids.add(i.integrationId));
        return ids;
    }, [projectConnections, projectOAuthIntegrations]);

    // Split integrations into Installed and Available
    const { installed, available } = useMemo(() => {
        const installed: typeof INTEGRATION_REGISTRY = [];
        const available: typeof INTEGRATION_REGISTRY = [];

        INTEGRATION_REGISTRY.forEach((integration) => {
            if (connectedIntegrationIds.has(integration.id)) {
                installed.push(integration);
            } else {
                available.push(integration);
            }
        });

        // Sort alphabetically
        installed.sort((a, b) => a.name.localeCompare(b.name));
        available.sort((a, b) => a.name.localeCompare(b.name));

        return { installed, available };
    }, [connectedIntegrationIds]);

    const selectedIntegration = useMemo(() =>
        INTEGRATION_REGISTRY.find(i => i.id === selectedIntegrationId),
        [selectedIntegrationId]
    );

    if (!project) {
        return (
            <div className="flex items-center justify-center h-full text-muted-foreground">
                No project selected
            </div>
        );
    }

    return (
        <div className="relative h-full overflow-hidden bg-background/50">
            {/* Main Grid Area */}
            <ScrollArea className="h-full w-full">
                <div className="p-8 space-y-12 max-w-7xl mx-auto">
                    {/* Header */}
                    <div className="flex flex-col gap-2 pb-4 border-b border-border/40">
                        <h1 className="text-3xl font-bold tracking-tight">Integrations Library</h1>
                        <p className="text-muted-foreground text-lg max-w-2xl">
                            Manage your installed integrations and discover new ones.
                        </p>
                    </div>

                    {isLoading ? (
                        <div className="space-y-10">
                            <div className="space-y-4">
                                <Skeleton className="h-8 w-32" />
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                    {[1, 2, 3, 4].map((j) => (
                                        <Skeleton key={j} className="aspect-square rounded-2xl" />
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-12 pb-20">
                            {/* Installed Integrations */}
                            {installed.length > 0 && (
                                <section className="space-y-6">
                                    <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                                        <Rocket className="h-5 w-5 text-primary" />
                                        Connected Integrations
                                        <span className="text-sm font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full ml-2">
                                            {installed.length}
                                        </span>
                                    </h2>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                        {installed.map((integration) => (
                                            <IntegrationCard
                                                key={integration.id}
                                                integration={integration}
                                                isConnected={true}
                                                isSelected={selectedIntegrationId === integration.id}
                                                onClick={() => setSelectedIntegrationId(integration.id)}
                                            />
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* Available Integrations */}
                            <section className="space-y-6">
                                <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                                    <Grid className="h-5 w-5 text-muted-foreground" />
                                    Available Integrations
                                    <span className="text-sm font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded-full ml-2">
                                        {available.length}
                                    </span>
                                </h2>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                    {available.map((integration) => (
                                        <IntegrationCard
                                            key={integration.id}
                                            integration={integration}
                                            isConnected={false}
                                            isSelected={selectedIntegrationId === integration.id}
                                            onClick={() => setSelectedIntegrationId(integration.id)}
                                        />
                                    ))}
                                </div>
                            </section>
                        </div>
                    )}
                </div>
            </ScrollArea>

            {/* Inspector Panel */}
            {selectedIntegration && project && (
                <div className="absolute top-0 right-0 bottom-0 w-[400px] border-l border-border/50 bg-background z-50 shadow-2xl">
                    <IntegrationPanel
                        integration={selectedIntegration}
                        projectId={project.id}
                        connection={getConnectionForIntegration(selectedIntegration.id)}
                        oauthIntegration={getOAuthIntegrationForProject(selectedIntegration.id)}
                        userOAuthIntegration={getUserOAuthIntegration(selectedIntegration.id)}
                        onUpdate={refetch}
                        onClose={() => setSelectedIntegrationId(null)}
                    />
                </div>
            )}
        </div>
    );
}
