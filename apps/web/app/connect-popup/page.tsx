"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2Icon, CheckCircle2, XCircle } from "lucide-react";

export default function ConnectPopupPage() {
    const searchParams = useSearchParams();
    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const success = searchParams.get("success");
        const error = searchParams.get("error");
        const state = searchParams.get("state");
        const integration = searchParams.get("integration");

        if (success === "true") {
            setStatus("success");
            setMessage(`Connected to ${integration || "integration"} successfully!`);

            // Notify parent window via localStorage
            if (state) {
                localStorage.setItem(
                    `oauth_result_${state}`,
                    JSON.stringify({ success: true, integration })
                );
            }

            // Close popup after short delay
            setTimeout(() => {
                window.close();
            }, 1500);
        } else if (error) {
            setStatus("error");
            setMessage(getErrorMessage(error));

            // Notify parent window via localStorage
            if (state) {
                localStorage.setItem(
                    `oauth_result_${state}`,
                    JSON.stringify({ success: false, error })
                );
            }

            // Close popup after longer delay so user can read error
            setTimeout(() => {
                window.close();
            }, 3000);
        } else {
            // Legacy supabase connection or unknown state
            setStatus("success");
            setMessage("Connection successful!");

            localStorage.setItem('supabase-connection-status', JSON.stringify({
                connected: true,
                timestamp: Date.now().toString()
            }));

            setTimeout(() => {
                localStorage.removeItem('supabase-connection-status');
                window.close();
            }, 1000);
        }
    }, [searchParams]);

    return (
        <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8">
            {status === "loading" && (
                <>
                    <Loader2Icon className="size-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Processing...</p>
                </>
            )}

            {status === "success" && (
                <>
                    <CheckCircle2 className="size-12 text-green-500" />
                    <p className="text-lg font-medium text-center">{message}</p>
                    <p className="text-sm text-muted-foreground">
                        This window will close automatically...
                    </p>
                </>
            )}

            {status === "error" && (
                <>
                    <XCircle className="size-12 text-red-500" />
                    <p className="text-lg font-medium text-center text-red-600">
                        Connection Failed
                    </p>
                    <p className="text-sm text-muted-foreground text-center max-w-md">
                        {message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                        This window will close automatically...
                    </p>
                </>
            )}
        </div>
    );
}

function getErrorMessage(error: string): string {
    const errorMessages: Record<string, string> = {
        access_denied: "You denied access to the integration.",
        invalid_or_expired_state: "The authorization request expired. Please try again.",
        missing_code_or_state: "Missing authorization data. Please try again.",
        token_exchange_failed: "Failed to complete authorization. Please try again.",
        integration_not_found: "Integration not found.",
        unsupported_auth_type: "This integration type is not supported.",
    };

    return errorMessages[error] || `An error occurred: ${error}`;
}
