import { TextShimmer } from "@/components/ui/text-shimmer";
import { FileCheck } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { memo } from "react";

const ReadFileToolComponent = ({ filePath, isCompleted }: { filePath: string; isCompleted?: boolean }) => {
    return (
        <div className="cursor-pointer flex w-full items-center group min-w-0">
            <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                {isCompleted ? <FileCheck size={14} /> : <Spinner className="size-[14px]" />}
                {isCompleted ? "Read file" : "Reading file"}
            </div>
            <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate font-medium text-text-info italic" title={filePath}>
                {isCompleted ? (
                    filePath
                ) : (
                    <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                        {filePath}
                    </TextShimmer>
                )}
            </div>
        </div>
    );
};

export const ReadFileTool = memo(ReadFileToolComponent);