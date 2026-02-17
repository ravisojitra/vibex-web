import { ChevronRight, Database } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo } from "react";
import { cn } from "@/lib/utils";
import { CodeBlock } from "../elements/code-block";
import { Spinner } from "@/components/ui/spinner";

const DatabaseAgentToolComponent = ({
    prompt,
    isCompleted,
}: {
    prompt: string;
    isCompleted: boolean;
}) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                    {isCompleted ? <Database size={14} /> : <Spinner className="size-[14px]" />}
                    {isCompleted
                        ? "Database integration complete"
                        : <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                            Integrating database...
                        </TextShimmer>
                    }
                </div>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                        isOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="pt-2 pl-1">
                <div className="relative pl-4">
                    <CodeBlock code={prompt} language="typescript" />
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const DatabaseAgentTool = memo(DatabaseAgentToolComponent);
