'use client';

import { Check, Plus } from 'lucide-react';
import { IntegrationLogo } from './integration-logo';
import type { IntegrationDefinition } from '@vibex/types';
import { cn } from '@/lib/utils';

interface IntegrationCardProps {
    integration: IntegrationDefinition;
    isConnected: boolean;
    isSelected?: boolean;
    onClick: () => void;
}

export function IntegrationCard({
    integration,
    isConnected,
    isSelected,
    onClick,
}: IntegrationCardProps) {
    // For demo: simulate error state
    const hasError = false;

    return (
        <div
            className={cn(
                'group relative flex flex-col items-center justify-center p-6 aspect-square rounded-2xl border transition-all duration-300 cursor-pointer',
                'bg-card hover:bg-accent/50 hover:scale-[1.02] hover:shadow-xl',
                isSelected && 'ring-2 ring-primary border-primary/50 bg-primary/5',
                isConnected && !isSelected && 'border-primary/20 bg-primary/5',
                !isConnected && !isSelected && 'border-border/50',
                hasError && 'border-destructive/50 bg-destructive/5'
            )}
            onClick={onClick}
        >
            {/* Logo */}
            <div className="mb-4 relative">
                <div className={cn(
                    "p-3 rounded-xl bg-background shadow-sm transition-transform duration-300 group-hover:scale-110",
                    isConnected ? "ring-2 ring-primary/20" : "ring-1 ring-border"
                )}>
                    <IntegrationLogo
                        integrationId={integration.id}
                        name={integration.name}
                        size="lg"
                        className="h-10 w-10"
                    />
                </div>

                {/* Connection Badge (Overlay) */}
                {isConnected && (
                    <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5 shadow-sm">
                        <Check className="h-3 w-3" />
                    </div>
                )}
                {!isConnected && (
                    <div className="absolute -bottom-1 -right-1 bg-muted-foreground text-white rounded-full p-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="h-3 w-3" />
                    </div>
                )}
            </div>

            {/* Name */}
            <h3 className="font-medium text-sm text-center text-foreground/90 group-hover:text-foreground line-clamp-1 px-2">
                {integration.name}
            </h3>
        </div>
    );
}
