"use client";
import { ChevronRight, FilePlus, CircleX } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo } from "react";
import { CodeBlock } from "../elements/code-block";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { ToolState } from "@vibex/types/chat";

const CreateFileToolComponent = ({ filePath, content, isCompleted, state }: { filePath: string; content?: string; isCompleted?: boolean, state?: ToolState }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isError = state === "output-error";

    const getIcon = () => {
        if (isError) return <CircleX size={14} className="text-destructive" />;
        if (isCompleted) return <FilePlus size={14} />;
        return <Spinner className="size-[14px]" />;
    };

    const getLabel = () => {
        if (isError) return 'Failed to create file';
        if (isCompleted) return 'Created file';
        return 'Creating file...';
    };

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className={cn(
                    "flex gap-2 items-center font-medium shrink-0",
                    isError ? "text-destructive" : "text-popover-foreground"
                )}>
                    {getIcon()}
                    {getLabel()}
                </div>
                <div className={cn(
                    "font-medium truncate pl-1.5 py-0.5 italic",
                    isError ? "text-destructive" : "text-text-info"
                )} title={filePath}>
                    {isCompleted || isError ? (
                        filePath
                    ) : (
                        <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                            {filePath}
                        </TextShimmer>
                    )}
                </div>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                        isOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="pt-2 pl-1">
                <div className="relative">
                    <CodeBlock code={content || ''} language="typescript" showLineNumbers />
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const CreateFileTool = memo(CreateFileToolComponent);
