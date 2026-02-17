import { Globe, ExternalLink } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import Link from "next/link";
import { memo } from "react";

const WebSearchToolComponent = ({
    url,
    method,
    data,
    headers
}: {
    url: string;
    method: string;
    data: string;
    headers: string;
}) => {
    return (
        <div className="cursor-pointer flex w-full items-center group min-w-0">
            <div className="flex gap-1 items-center text-popover-foreground font-medium shrink-0">
                <Globe size={14} />
                Web Search
            </div>
            <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate" title={url}>
                <TextShimmer className="dark:[--base-gradient-color:#C2E0FF] font-medium italic" duration={1.5}>
                    {url}
                </TextShimmer>
                <Link href={url} target="_blank">
                    <ExternalLink className="size-4" />
                </Link>
            </div>
        </div>
    );
};

export const WebSearchTool = memo(WebSearchToolComponent);
