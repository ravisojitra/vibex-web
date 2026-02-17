"use client";

import type { Action } from "@/types/actions";
import { cn } from "@/lib/utils";
import { getIconByName } from "./action-icons";

interface ActionItemProps {
    action: Action;
    isActive?: boolean;
    searchTerm?: string;
    highlightMatch?: (text: string, term: string) => React.ReactNode;
    onSelect: () => void;
}

export function ActionItem({
    action,
    isActive = false,
    searchTerm = "",
    highlightMatch,
    onSelect,
}: ActionItemProps) {
    const IconComponent = getIconByName(action.icon);

    const displayName =
        highlightMatch && searchTerm
            ? highlightMatch(action.name, searchTerm)
            : action.name;

    return (
        <div
            className={cn(
                "flex items-center gap-2.5 px-2 py-1.5 rounded-md cursor-pointer transition-colors",
                isActive
                    ? "bg-accent"
                    : "hover:bg-accent/40"
            )}
            onClick={onSelect}
            role="option"
            aria-selected={isActive}
        >
            {/* Icon - minimal style */}
            <div
                className={cn(
                    "flex items-center justify-center w-5 h-5 shrink-0",
                    isActive ? "text-foreground" : "text-muted-foreground"
                )}
            >
                {IconComponent ? (
                    <IconComponent size={14} strokeWidth={1.5} />
                ) : (
                    <span className="text-xs">{action.icon}</span>
                )}
            </div>

            {/* Name and description */}
            <div className="flex-1 min-w-0">
                <div
                    className={cn(
                        "text-[13px] leading-tight truncate",
                        isActive ? "text-foreground" : "text-foreground/90"
                    )}
                >
                    {displayName}
                </div>
                <div className="text-[11px] leading-tight text-muted-foreground/70 truncate">
                    {action.description}
                </div>
            </div>
        </div>
    );
}
