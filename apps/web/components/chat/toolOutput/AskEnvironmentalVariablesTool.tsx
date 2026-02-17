"use client";

import { useState } from "react";
import { Path, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/password-input";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { AskEnvironmentalVariablesTool as AskEnvironmentalVariablesToolType, ChatMessage } from "@/types/chat";
import { ToolOutputCard } from "./ToolOutputCard";
import { toast } from "sonner";
import { saveProjectEnvironmentVariables } from "@/lib/api/projects";
import { useProjectId } from "@/stores/project-store";
import { ToolState } from "@vibex/types/chat";

export const AskEnvironmentalVariablesTool = ({
    variableNames = [],
    sendMessage,
    isLastMessage,
    isStreaming,
    addToolOutput,
    toolCallId,
    output,
    state
}: {
    variableNames: string[],
    sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
    isLastMessage: boolean,
    isStreaming: boolean
    addToolOutput: UseChatHelpers<ChatMessage>["addToolOutput"];
    toolCallId: string;
    output: AskEnvironmentalVariablesToolType["output"];
    state?: ToolState
}) => {
    if (!state || !["input-available", "output-available"].includes(state)) {
        return null
    }

    const safeVariableNames = Array.isArray(variableNames) ? variableNames : [];
    const [isSubmitting, setIsSubmitting] = useState(false);
    const projectId = useProjectId() || '';

    const defaultValues: Record<string, string> = {};
    safeVariableNames.forEach((field) => {
        defaultValues[field] = '';
    });

    const form = useForm<FormData>({
        defaultValues,
    });

    const onSubmit = async (data: FormData) => {
        setIsSubmitting(true);
        try {
            await saveProjectEnvironmentVariables({
                projectId: projectId,
                environmentVariables: data as unknown as Record<string, string>,
            });
            await addToolOutput({
                toolCallId,
                tool: 'ask_environmental_variables',
                output: { status: "ENV_VARIABLES_PROVIDED" },
            });
            sendMessage();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "An error occurred while saving environment variables.";
            toast.error(message);
            await addToolOutput({
                toolCallId,
                tool: 'ask_environmental_variables',
                output: { status: "ENV_VARIABLES_CANCELLED" },
            });
            sendMessage();
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-[14px]">
                <ToolOutputCard
                    header={
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm flex-1">Request Environment Variable</p>
                            {output?.status === "ENV_VARIABLES_PROVIDED" && <p className="text-sm text-green-400">Submitted</p>}
                            {output?.status === "ENV_VARIABLES_CANCELLED" && <p className="text-sm">Cancelled</p>}
                        </div>
                    }
                    footer={output?.status !== "ENV_VARIABLES_PROVIDED" && output?.status !== "ENV_VARIABLES_CANCELLED" ? (
                        <div className="flex justify-end w-full">
                            <Button type="submit" size="sm" disabled={isSubmitting || !sendMessage || isStreaming}>
                                {isSubmitting ? "Submitting..." : "Submit"}
                            </Button>
                        </div>
                    ) : null}
                >
                    {!output?.status && <div className="flex flex-col gap-[14px] text-primary">
                        {safeVariableNames.map((variableName, index) => (
                            <FormField
                                key={`${variableName}-${index}`}
                                control={form.control}
                                disabled={isSubmitting || !isLastMessage}
                                name={variableName as Path<FormData>}
                                render={({ field: formField }) => {
                                    return <FormItem>
                                        <FormLabel>{variableName}</FormLabel>
                                        <FormControl>
                                            <PasswordInput
                                                className="h-7 rounded-sm"
                                                placeholder="Enter the value"
                                                {...formField}
                                                value={String(formField.value ?? '')}
                                                disabled={isSubmitting || !isLastMessage}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                }}
                            />
                        ))}
                    </div>}
                </ToolOutputCard>
            </form>
        </Form>
    );
};
