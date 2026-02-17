import { Terminal } from "lucide-react";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { Spinner } from "@/components/ui/spinner";
import { memo } from "react";

const NpmInstallToolComponent = ({ command, isCompleted }: { message?: string; command?: string; isCompleted?: boolean }) => {
    return (
        <div className="flex w-full items-center group min-w-0">
            <div className="flex gap-2 items-center text-popover-foreground font-medium shrink-0">
                {isCompleted ? <Terminal size={14} /> : <Spinner className="size-[14px]" />}
                {isCompleted ? "Installed" : "Installing"}
            </div>
            {command && <div className="flex-1 min-w-0 pl-1.5 py-0.5 truncate font-medium text-text-info italic">
                {isCompleted ? (
                    command.replace(/^npm install /, '')
                ) : (
                    <TextShimmer className="dark:[--base-gradient-color:#C2E0FF]" duration={1.5}>
                        {command.replace(/^npm install /, '')}
                    </TextShimmer>
                )}
            </div>}
        </div>
    );
};

export const NpmInstallTool = memo(NpmInstallToolComponent);
