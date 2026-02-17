import { Terminal, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Spinner } from "@/components/ui/spinner";
import type { BashTool as BashToolType } from "@/types/chat";

type BashToolProps = {
    command: string;
    description?: string;
    output: BashToolType["output"];
};

const BashToolComponent = ({
    command,
    description,
    output,
}: BashToolProps) => {
    const [isOpen, setIsOpen] = useState(false);

    const isSuccessful = output?.success
    const isCompleted = !!output
    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                    {isCompleted ? <Terminal size={14} /> : <Spinner className="size-[14px]" />}
                    Bash
                </div>
                <div className="min-w-0 pl-1.5 py-0.5 truncate font-mono text-xs text-text-info text-left" title={command}>
                    {isCompleted ? (
                        <span className="italic">{description || command}</span>
                    ) : (
                        <TextShimmer className="dark:[--base-gradient-color:#C2E0FF] italic" duration={1.5}>
                            {description || command}
                        </TextShimmer>
                    )}
                </div>
                {isCompleted && (
                    <ChevronRight
                        className={cn(
                            "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                            isOpen && "rotate-90"
                        )}
                    />
                )}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
                <div className="rounded-md border border-border overflow-hidden">
                    {output?.stdout && (
                        <pre className="p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap break-all max-h-[300px] overflow-y-auto">
                            {output.stdout}
                        </pre>
                    )}
                    {!isSuccessful && output?.message && (
                        <div className="px-3 py-2 text-xs text-red-500 border-t border-border bg-red-500/5">
                            {output.message}
                        </div>
                    )}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const BashTool = memo(BashToolComponent);
