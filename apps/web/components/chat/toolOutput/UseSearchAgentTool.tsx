"use client";

import { Search, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo, useMemo } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import { Response } from "../elements/response";
import { useDataStream } from "../data-stream-provider";
import type { CustomUIDataTypes } from "@/types/chat";
import type { DataUIPart } from "ai";

type UseSearchAgentToolOutput = string | {
    success?: boolean;
    summary?: string;
};

type UseSearchAgentToolProps = {
    query: string;
    context?: string;
    output?: UseSearchAgentToolOutput;
};

const getOutputSummary = (output: UseSearchAgentToolOutput | undefined): string | undefined => {
    if (!output) return undefined;
    if (typeof output === "string") return output;
    return output.summary;
};

const isOutputSuccessful = (output: UseSearchAgentToolOutput | undefined): boolean => {
    if (!output) return true;
    if (typeof output === "string") return true;
    return output.success !== false;
};

type ToolInputEvent = {
    toolName: string;
    input: Record<string, unknown>;
};

const getToolDisplayName = (toolName: string): string => {
    const toolNameMap: Record<string, string> = {
        grep_search: "Searching",
        read_file: "Reading",
        list_files: "Listing files",
        find_files: "Finding files",
        request_fulfilled: "Completing",
    };
    return toolNameMap[toolName] || toolName;
};

const formatToolInput = (toolName: string, input: Record<string, unknown>): string => {
    switch (toolName) {
        case "grep_search":
            return `"${input.search_term}"`;
        case "glob_pattern":
            return `"${String(input.glob_pattern).slice(0, 50)}"`
        case "read_file":
            return String(input.file_path || "").split("/").pop() || "";
        case "list_files":
        case "find_files":
            return String(input.directory || input.pattern || "");
        case "bash":
            return String(input.command || "").slice(0, 50)
        default:
            return "";
    }
};

const getSearchAgentProgress = (dataStream: DataUIPart<CustomUIDataTypes>[]): ToolInputEvent[] => {
    return dataStream
        .filter(chunk => chunk.type === "data-search-agent-progress")
        .map(chunk => chunk.data.delta)
        .filter(delta => delta.type === "tool-input-available" && delta.toolName)
        .map(delta => ({
            toolName: delta.toolName!,
            input: delta.input || {},
        }));
};

const UseSearchAgentToolComponent = ({
    query,
    context,
    output,
}: UseSearchAgentToolProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const { dataStream } = useDataStream();

    const isCompleted = !!output;
    const isSuccessful = isOutputSuccessful(output);
    const summary = getOutputSummary(output);

    const toolEvents = useMemo(() => {
        if (isCompleted) return [];
        return getSearchAgentProgress(dataStream);
    }, [dataStream, isCompleted]);

    const latestEvent = toolEvents[toolEvents.length - 1];

    return (
        <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 text-sm items-center text-popover-foreground font-medium shrink-0">
                    {isCompleted ? (
                        isSuccessful ? (
                            <CheckCircle2 size={14} className="text-zinc-500 dark:text-zinc-400" />
                        ) : (
                            <XCircle size={14} className="text-zinc-500" />
                        )
                    ) : (
                        <Spinner className="size-[14px]" />
                    )}
                    <Search size={14} />
                </div>
                <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate font-medium text-left" title={query}>
                    {isCompleted ? (
                        <span className="text-popover-foreground">
                            {isSuccessful ? "Codebase search complete" : "Search failed"}
                        </span>
                    ) : (
                        <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                            {latestEvent
                                ? `${getToolDisplayName(latestEvent.toolName)} ${formatToolInput(latestEvent.toolName, latestEvent.input)}`
                                : "Searching codebase..."}
                        </TextShimmer>
                    )}
                </div>
                {(isCompleted && summary) || (!isCompleted && toolEvents.length > 0) ? (
                    <ChevronRight
                        className={cn(
                            "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                            isOpen && "rotate-90"
                        )}
                    />
                ) : null}
            </CollapsibleTrigger>

            {/* Show tool progress while streaming */}
            {!isCompleted && toolEvents.length > 0 && (
                <CollapsibleContent className="pt-2 pl-1">
                    <div className="relative border-l-2 border-border pl-4 space-y-1">
                        {toolEvents.slice(-5).map((event, index) => (
                            <div
                                key={index}
                                className={cn(
                                    "text-xs text-muted-foreground flex items-center gap-1.5",
                                    index === toolEvents.slice(-5).length - 1 && "text-foreground"
                                )}
                            >
                                <span className="text-muted-foreground">
                                    {getToolDisplayName(event.toolName)}
                                </span>
                                <span className="truncate max-w-[200px]">
                                    {formatToolInput(event.toolName, event.input)}
                                </span>
                            </div>
                        ))}
                    </div>
                </CollapsibleContent>
            )}

            {/* Show summary when completed */}
            {isCompleted && summary && (
                <CollapsibleContent className="pt-2 pl-1">
                    <div className="relative border-l-2 border-border pl-4 space-y-3">
                        <div className="bg-muted rounded-md px-3 py-2">
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">Query</div>
                            <div className="text-xs text-foreground/80 italic">{query}</div>
                        </div>
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                            <Response>{summary}</Response>
                        </div>
                    </div>
                </CollapsibleContent>
            )}
        </Collapsible>
    );
};

export const UseSearchAgentTool = memo(UseSearchAgentToolComponent);
