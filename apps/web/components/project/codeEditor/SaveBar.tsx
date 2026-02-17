'use client';

import { Button } from "@/components/ui/button";
import { Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SaveBarProps {
  onSave: () => void;
  onReset: () => void;
  isLoading: boolean;
  error: string | null;
}

export function SaveBar({ onSave, onReset, isLoading, error }: SaveBarProps) {
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-5 duration-300">
      <div className={cn(
        "flex items-center gap-3 p-2 rounded-sm shadow-lg border backdrop-blur-sm",
        "bg-background border-border text-popover-foreground"
      )}>
        {/* Icon */}
        {/* <div className="flex items-center gap-2.5">
          <div className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
          </div>
          <span className="text-sm font-medium">
            Unsaved changes
          </span>
        </div> */}

        {/* Error Message */}
        {error && (
          <div className="flex items-center gap-1.5 pl-3">
            <AlertCircle className="w-4 h-4 text-destructive" />
            <span className="text-xs text-destructive max-w-[200px] truncate font-medium">
              {error}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button
            onClick={onReset}
            variant="ghost"
            size="sm"
            disabled={isLoading}
            className="h-7 px-3"
          >
            Reset
          </Button>
          <Button
            onClick={onSave}
            size="sm"
            disabled={isLoading}
            className="h-7 min-w-[60px]"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Save
                {/* <kbd className="ml-2 hidden sm:inline-flex h-4 select-none items-center gap-1 rounded border border-primary-foreground/20 bg-primary-foreground/10 px-1.5 font-mono text-[10px] font-medium text-primary-foreground/80">
                  <span className="text-xs">⌘</span>S
                </kbd> */}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
