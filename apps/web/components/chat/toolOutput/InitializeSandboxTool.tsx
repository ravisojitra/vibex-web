import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { ToolOutputCard } from "./ToolOutputCard";

interface InitializeSandboxToolProps {
    boilerplate?: string;
    status?: 'loading' | 'success' | 'error';
    sandboxId?: string;
    previewUrl?: string;
    error?: string;
}

export const InitializeSandboxTool = ({
    status = 'loading',
    error
}: InitializeSandboxToolProps) => {
    const getStatusIcon = () => {
        switch (status) {
            case 'success':
                return <CheckCircle2 className="size-5 text-primary" />;
            case 'error':
                return <XCircle className="size-5 text-red-600 dark:text-red-400" />;
            default:
                return <Loader2 className="size-5 text-primary animate-spin" />;
        }
    };

    return (
        <>
            <ToolOutputCard>
                <div className="flex flex-col gap-[14px] text-primary">
                    <div className="flex items-start gap-3">
                        {getStatusIcon()}
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className={`font-semibold text-sm ${status === 'error' ? 'text-red-400' : ''}`}>
                                    {status === 'success' ? 'Sandbox Initialized' : status === 'error' ? 'Initialization Failed' : 'Initializing Sandbox...'}
                                </span>
                            </div>
                            {status === 'error' && (
                                <p className="text-xs text-red-600 dark:text-red-400">
                                    {error || 'Failed to initialize sandbox. Please try again.'}
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </ToolOutputCard>
        </>
    );
};
