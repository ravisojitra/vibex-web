import { FileEdit, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useState, memo } from "react";
import { CodeBlock } from "../elements/code-block";
import { Spinner } from "@/components/ui/spinner";
import { TextShimmer } from "@/components/ui/text-shimmer";

const EditFileToolComponent = ({ filePath, code, isCompleted }: { filePath: string; code: string; isCompleted?: boolean }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                    {isCompleted ? <FileEdit size={14} /> : <Spinner className="size-[14px]" />}
                    {isCompleted ? "Edited file" : "Editing file"}
                </div>
                <div className="font-medium truncate pl-1.5 py-0.5 text-text-info italic" title={filePath}>
                    {isCompleted ? (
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
                    <CodeBlock code={code} language="typescript" showLineNumbers />
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const EditFileTool = memo(EditFileToolComponent);
