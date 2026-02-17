import { Braces } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { memo } from "react";

const CodebaseSearchToolComponent = ({
    query
}: {
    query: string;
}) => {

    return (
        <div className="cursor-pointer flex w-full items-center group min-w-0">
            <div className="flex gap-1 items-center text-popover-foreground font-medium shrink-0">
                <Braces size={14} />
                Codebase Search
            </div>
            <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate" title={query}>
                <TextShimmer className="dark:[--base-gradient-color:#C2E0FF] font-medium italic" duration={1.5}>
                    {query}
                </TextShimmer>
            </div>
        </div>
    );
};

export const CodebaseSearchTool = memo(CodebaseSearchToolComponent);
