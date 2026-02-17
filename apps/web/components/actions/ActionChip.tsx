"use client";

import { X } from "lucide-react";
import type { Action } from "@/types/actions";
import { getIconByName } from "./action-icons";
import { cn } from "@/lib/utils";

interface ActionChipProps {
  action: Action;
  onRemove: () => void;
  className?: string;
}

export function ActionChip({ action, onRemove, className }: ActionChipProps) {
  const IconComponent = getIconByName(action.icon);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5",
        "bg-secondary text-foreground rounded-md text-xs",
        "border border-border",
        className
      )}
    >
      {/* Icon */}
      <span className="flex items-center justify-center w-4 h-4 text-muted-foreground">
        {IconComponent ? (
          <IconComponent size={14} />
        ) : (
          <span className="text-xs">{action.icon}</span>
        )}
      </span>

      {/* Action name */}
      <span className="font-medium">{action.name}</span>

      {/* Remove button */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemove();
        }}
        className="flex items-center justify-center w-4 h-4 rounded hover:bg-border transition-colors text-muted-foreground hover:text-foreground"
        aria-label={`Remove ${action.name}`}
      >
        <X size={12} />
      </button>
    </span>
  );
}
