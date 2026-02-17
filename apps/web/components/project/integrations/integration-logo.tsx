'use client';

import { getIntegrationIcon, hasIntegrationIcon } from '@/lib/integration-icons';
import { cn } from '@/lib/utils';

interface IntegrationLogoProps {
    integrationId: string;
    name: string;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}

const sizeClasses = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
};

// Generate a consistent color based on the integration ID
const getColorFromId = (id: string) => {
    const colors = [
        'from-blue-500 to-blue-600',
        'from-emerald-500 to-emerald-600',
        'from-violet-500 to-violet-600',
        'from-orange-500 to-orange-600',
        'from-pink-500 to-pink-600',
        'from-cyan-500 to-cyan-600',
        'from-amber-500 to-amber-600',
        'from-red-500 to-red-600',
    ];
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
};

export function IntegrationLogo({ integrationId, name, size = 'md', className }: IntegrationLogoProps) {
    // Check if we have a custom icon for this integration
    const hasCustomIcon = hasIntegrationIcon(integrationId);
    const IconComponent = getIntegrationIcon(integrationId);

    // If we have a custom icon, render it
    if (hasCustomIcon && IconComponent) {
        return (
            <div className={cn(sizeClasses[size], "rounded-lg bg-card flex justify-center items-center bg-muted", className)}>
                <IconComponent size={20} />
            </div>
        );
    }

    // Fallback: Generate initials for display
    const initials = name
        .split(' ')
        .map((word) => word[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    return (
        <div
            className={cn(
                sizeClasses[size],
                "flex-shrink-0 rounded-lg bg-gradient-to-br flex items-center justify-center",
                getColorFromId(integrationId),
                className
            )}
        >
            <span className="text-white font-semibold">{initials}</span>
        </div>
    );
}
