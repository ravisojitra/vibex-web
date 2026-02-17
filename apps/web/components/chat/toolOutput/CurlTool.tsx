import { Link, Wifi } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { useState, memo } from "react";
import { CodeBlock } from "../elements/code-block";

const CurlToolComponent = ({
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
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="not-prose mb-3 w-full rounded-lg border border-rose-200/50 bg-gradient-to-br from-rose-50/50 to-pink-50/30 shadow-sm transition-all hover:shadow-md dark:border-rose-800/30 dark:from-rose-950/20 dark:to-pink-950/20"
        >
            <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 p-4 group">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 dark:bg-rose-900/30">
                        <Link className="size-4 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div className="flex flex-col items-start gap-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-foreground">HTTP Request</span>
                            {method && (
                                <Badge variant="outline" className="text-xs font-mono">
                                    {method}
                                </Badge>
                            )}
                        </div>
                        <TextShimmer className="font-mono text-xs truncate max-w-full" duration={1.5}>
                            {url}
                        </TextShimmer>
                    </div>
                </div>
                <Badge variant="secondary" className="flex items-center gap-1 rounded-full text-xs shrink-0">
                    <Wifi className="size-3" />
                    <span>API</span>
                </Badge>
            </CollapsibleTrigger>

            <CollapsibleContent className="px-4 pb-4 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2">
                        <div className="h-px flex-1 bg-gradient-to-r from-rose-200/50 to-transparent dark:from-rose-800/30" />
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Response</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-rose-200/50 to-transparent dark:from-rose-800/30" />
                    </div>
                    <div className="rounded-lg overflow-hidden border border-rose-200/30 dark:border-rose-800/30">
                        <CodeBlock code={data} language="json" />
                    </div>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
};

export const CurlTool = memo(CurlToolComponent);
