import { FolderSearch, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo } from "react";
import { cn } from "@/lib/utils";

const GlobSearchToolComponent = ({
    toolCallId,
    pattern,
    basePath,
    files,
}: {
    toolCallId: string;
    pattern: string;
    basePath: string;
    files: string[];
}) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 text-sm items-center text-popover-foreground font-medium shrink-0">
                    <FolderSearch size={14} />
                    Glob Search
                </div>
                <div className="font-medium truncate pl-1.5 py-0.5 text-text-info italic" title={pattern}>{pattern}</div>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                        isOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="pt-2 pl-1">
                <div className="relative pl-4 space-y-1">
                    {files?.map((file, idx) => (
                        <div key={`${file}-${idx}-${toolCallId}`} className="flex items-center gap-2 font-mono text-xs text-foreground/80 hover:text-foreground transition-colors">
                            <span>{file}</span>
                        </div>
                    ))}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const GlobSearchTool = memo(GlobSearchToolComponent);
