import { FilePlus, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useState, memo } from "react";
import { CodeBlock } from "../elements/code-block";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { ToolState } from "@vibex/types/chat";

const CreateMultiFileToolComponent = ({ toolCallId, filePaths, codes, state }: { toolCallId: string, filePaths: (string | undefined)[], codes: (string | undefined)[], state?: ToolState }) => {

    if (!state || !["input-available", "output-available"].includes(state)) {
        return null
    }

    const files = filePaths.map((path, index) => {
        return {
            filePath: path,
            content: codes[index]
        }
    })
    const [mainOpen, setMainOpen] = useState(false);
    const [openFiles, setOpenFiles] = useState<Set<number>>(new Set());

    const toggleFile = (index: number) => {
        const newOpenFiles = new Set(openFiles);
        if (newOpenFiles.has(index)) {
            newOpenFiles.delete(index);
        } else {
            newOpenFiles.add(index);
        }
        setOpenFiles(newOpenFiles);
    };

    return (
        <Collapsible
            open={mainOpen}
            onOpenChange={setMainOpen}
            className="w-full"
        >
            <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                <div className="flex gap-2 items-center font-medium shrink-0">
                    {files.every(file => file.content) ? <FilePlus size={14} /> : <Spinner className="size-[14px]" />}
                    {
                        files.every(file => file.content)
                            ? <p className="text-text-info">
                                {`${files.length} files created`}
                            </p>
                            : <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>{`Creating ${files.length} ${files.length === 1 ? 'file' : 'files'}...`}</TextShimmer>
                    }
                </div>
                <ChevronRight
                    className={cn(
                        "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                        mainOpen && "rotate-90"
                    )}
                />
            </CollapsibleTrigger>

            <CollapsibleContent className="py-1 pl-4">
                {files?.map((file, index) => (
                    <Collapsible
                        key={toolCallId + index}
                        open={openFiles.has(index)}
                        onOpenChange={() => toggleFile(index)}
                        className="w-full"
                    >
                        <CollapsibleTrigger className="cursor-pointer flex w-full items-center group min-w-0">
                            <div className="flex gap-1 items-center text-popover-foreground font-medium shrink-0">
                                {file.content ? <FilePlus size={14} /> : <Spinner className="size-[14px]" />}
                            </div>
                            <div className="font-medium truncate pl-1.5 py-0.5 text-text-info italic" title={file.filePath}>
                                {file.content ? (
                                    file.filePath
                                ) : (
                                    <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                                        {file.filePath || ""}
                                    </TextShimmer>
                                )}
                            </div>
                            <ChevronRight
                                className={cn(
                                    "h-4 w-4 ml-0.5 text-popover-foreground transition-transform duration-200 shrink-0",
                                    openFiles.has(index) && "rotate-90"
                                )}
                            />
                        </CollapsibleTrigger>

                        {file.content && (
                            <CollapsibleContent className="pt-2 pl-1">
                                <div className="relative max-h-[600px] overflow-y-auto overflow-x-auto">
                                    <div className="min-w-full">
                                        <CodeBlock
                                            code={file.content}
                                            language="typescript"
                                            showLineNumbers
                                        />
                                    </div>
                                </div>
                            </CollapsibleContent>
                        )}
                    </Collapsible>
                ))}
            </CollapsibleContent>
        </Collapsible>
    );
};

export const CreateMultiFileTool = memo(CreateMultiFileToolComponent);