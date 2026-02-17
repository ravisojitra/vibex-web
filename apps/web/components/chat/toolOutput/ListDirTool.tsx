import { FolderOpen, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";

const ListDirToolComponent = ({
    relativeWorkspacePath,
    contents,
    toolCallId,
}: {
    relativeWorkspacePath: string;
    explanation: string;
    contents: { name: string; isDir: boolean }[];
    toolCallId: string;
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const safeContents = contents || [];

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 text-sm items-center text-popover-foreground font-medium shrink-0">
                    <FolderOpen size={14} />
                    List directory
                </div>
                <div className="font-medium truncate pl-1.5 py-0.5 text-text-info italic" title={relativeWorkspacePath}>{relativeWorkspacePath}</div>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                        isOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="pt-2 pl-1">
                <div className="relative pl-4 space-y-1">
                    {safeContents.length > 0 ? (
                        safeContents.map((content, idx) => (
                            <div key={`${relativeWorkspacePath}-${idx}-${toolCallId}`} className="flex items-center gap-2 font-mono text-xs text-foreground/80 hover:text-foreground transition-colors">
                                <span>{content.name}</span>
                            </div>
                        ))
                    ) : (
                        <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground italic">
                            <span>No files found</span>
                        </div>
                    )}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const ListDirTool = memo(ListDirToolComponent);