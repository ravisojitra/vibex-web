import { Search } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { memo } from "react";

const GrepSearchToolComponent = ({
    searchTerm,
    fileGlob,
    caseInsensitive,
}: {
    searchTerm: string;
    fileGlob: string;
    caseInsensitive: boolean;
}) => {
    return (
        <div className="cursor-pointer flex w-full items-center group min-w-0">
            <div className="flex gap-1 items-center text-popover-foreground font-medium shrink-0">
                <Search size={14} />
                Search for
            </div>
            <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate" title={searchTerm}>
                <TextShimmer className="dark:[--base-gradient-color:#C2E0FF] font-medium italic" duration={1.5}>
                    {searchTerm}
                </TextShimmer>
            </div>
        </div>
    );
};

export const GrepSearchTool = memo(GrepSearchToolComponent);
