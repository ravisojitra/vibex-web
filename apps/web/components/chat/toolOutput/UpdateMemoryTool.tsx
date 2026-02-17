import { Brain, ChevronRight } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

type UpdateMemoryToolProps = {
    scope: string;
    content: string;
    isCompleted: boolean;
};

const scopeLabels: Record<string, string> = {
    architecture: "Architecture",
    preferences: "Preferences",
    patterns: "Patterns",
    blockers: "Blockers",
    lessons: "Lessons",
};

const UpdateMemoryToolComponent = ({
    scope,
    content,
    isCompleted,
}: UpdateMemoryToolProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const scopeLabel = scopeLabels[scope] || scope;

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                    {isCompleted ? <Brain size={14} /> : <Spinner className="size-[14px]" />}
                    {isCompleted
                        ? "Memory updated"
                        : <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                            Updating memory...
                        </TextShimmer>
                    }
                </div>
                <span className="ml-2 px-1.5 py-0.5 text-xs font-medium rounded bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20">
                    {scopeLabel}
                </span>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-auto text-popover-foreground transition-transform duration-200 shrink-0",
                        isOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="pt-2 pl-1">
                <div className="relative border-l-2 border-border pl-4">
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto">
                        {content}
                    </pre>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const UpdateMemoryTool = memo(UpdateMemoryToolComponent);
