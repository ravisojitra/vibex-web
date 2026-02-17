"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { ChatMessage, CustomUIDataTypes } from "@/types/chat";
import { Response } from "../elements/response";
import { useDataStream } from "../data-stream-provider";
import { DataUIPart } from "ai";
import { ToolOutputCard } from "./ToolOutputCard";

interface PRDDisplayToolProps {
    prd: string;
    sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
    isLastMessage: boolean;
    isStreaming: boolean;
}

const getStreamingPRD = (dataStream: DataUIPart<CustomUIDataTypes>[]) => {
    const chunks = dataStream.filter(chunk => chunk.type === "data-prd-tool-chunk");
    const lastChunk = chunks[chunks.length - 1];
    return lastChunk?.data.delta || "";
}

export const PRDDisplayTool = ({
    prd,
    sendMessage,
    isLastMessage,
    isStreaming
}: PRDDisplayToolProps) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { dataStream } = useDataStream();
    const finalPRD = prd || getStreamingPRD(dataStream);

    const isPRDAvailable = finalPRD && typeof finalPRD === 'string' && finalPRD.trim().length > 0;
    const isLoading = !isPRDAvailable;

    const handleConfirm = async () => {
        if (!sendMessage || !isPRDAvailable) return;

        setIsSubmitting(true);

        // Send the confirmed PRD back to backend
        sendMessage({
            role: "user",
            parts: [
                {
                    type: "text",
                    text: "I have reviewed the PRD. Please proceed.",
                },
            ],
        });

        setIsSubmitting(false);
    };
    return (
        <ToolOutputCard
            header={
                <div className="flex items-center justify-between gap-2">
                    <p className="text-sm flex-1">Product Requirements Document</p>
                    {!isLastMessage && <p className="text-sm">Submitted</p>}
                </div>
            }
            footer={isLastMessage ? (
                <div className="flex justify-end w-full">
                    <Button onClick={handleConfirm} disabled={isSubmitting || !sendMessage || isStreaming} size="sm">
                        {isSubmitting ? "Confirming..." : "Confirm PRD & Start Coding"}
                    </Button>
                </div>
            ) : null}
        >
            {isLastMessage && <div className="flex flex-col gap-[14px] text-primary">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-12 space-y-4">
                        <Spinner className="size-8 text-green-600 dark:text-green-400" />
                        <p className="text-sm text-muted-foreground">
                            Generating your Product Requirements Document...
                        </p>
                    </div>
                ) : (
                    <Response>{finalPRD}</Response>
                )}
            </div>}
        </ToolOutputCard>
    );
};
