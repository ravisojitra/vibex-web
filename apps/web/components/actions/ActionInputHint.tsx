"use client";

import { Lightbulb } from "lucide-react";
import type { Action } from "@/types/actions";
import { cn } from "@/lib/utils";

interface ActionInputHintProps {
  actions: Action[];
  className?: string;
}

export function ActionInputHint({ actions, className }: ActionInputHintProps) {
  if (actions.length === 0) return null;

  // Combine hints from multiple actions
  const hints = actions.map((action) => action.inputHint);
  const examples = actions.flatMap((action) => action.inputExamples || []);

  return (
    <div
      className={cn(
        "flex items-start gap-2 px-3 py-2",
        "bg-secondary/50 border border-border rounded-md",
        "text-sm",
        className
      )}
    >
      <Lightbulb size={16} className="mt-0.5 text-yellow-500/80 shrink-0" />
      <div className="flex-1 min-w-0">
        {/* Main hint */}
        <p className="font-medium text-muted-foreground">
          {hints.length === 1
            ? hints[0]
            : hints.map((h, i) => (
                <span key={i}>
                  {i > 0 && " + "}
                  {h}
                </span>
              ))}
        </p>

        {/* Examples */}
        {examples.length > 0 && (
          <p className="mt-1 text-xs text-muted-foreground/70">
            Examples:{" "}
            {examples.slice(0, 3).map((example, i) => (
              <span key={i}>
                {i > 0 && ", "}
                <span className="text-muted-foreground">"{example}"</span>
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}
