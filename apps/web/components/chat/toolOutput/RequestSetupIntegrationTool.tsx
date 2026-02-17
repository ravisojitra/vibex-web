"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, XCircle, ExternalLink, ShieldCheck, AlertCircle, Info } from "lucide-react";
import { ToolOutputCard } from "./ToolOutputCard";
import { IntegrationLogo } from "@/components/project/integrations/integration-logo";
import { OAuthConnectButton } from "@/components/project/integrations/oauth-connect-button";
import { createConnection, syncProjectEnv } from "@/lib/api/connections";
import { useProjectId } from "@/stores/project-store";
import { INTEGRATION_REGISTRY } from "@vibex/constants";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { ChatMessage } from "@/types/chat";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface RequestSetupIntegrationToolProps {
    integrationId: string;
    toolCallId: string;
    output?: {
        status: 'INTEGRATION_CONFIGURED' | 'INTEGRATION_CANCELLED';
        integrationId: string;
        integrationName?: string;
    };
    isLastMessage: boolean;
    isStreaming: boolean;
    sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
    addToolOutput: UseChatHelpers<ChatMessage>["addToolOutput"];
}

type FormData = Record<string, string>;

export function RequestSetupIntegrationTool({
    integrationId,
    toolCallId,
    output,
    isLastMessage,
    isStreaming,
    sendMessage,
    addToolOutput,
}: RequestSetupIntegrationToolProps) {
    const projectId = useProjectId() || '';
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);

    // Find integration definition
    const integration = INTEGRATION_REGISTRY.find(i => i.id === integrationId);

    // Build default values for API key form
    const defaultValues: FormData = {};
    if (integration?.requirements) {
        integration.requirements.forEach((req) => {
            defaultValues[req.envKey] = '';
        });
    }

    const form = useForm<FormData>({ defaultValues });

    // 1. Loading / Streaming State (Initial appearance before full content)
    if (isStreaming && !output && !integration) {
        return (
            <ToolOutputCard
                header={
                    <div className="flex items-center gap-3">
                        <Skeleton className="h-6 w-6 rounded-sm bg-muted/60" />
                        <div className="space-y-1">
                            <Skeleton className="h-4 w-24 bg-muted/60" />
                        </div>
                    </div>
                }
            >
                <div className="space-y-3">
                    <Skeleton className="h-8 w-full bg-muted/40" />
                    <Skeleton className="h-8 w-2/3 bg-muted/40" />
                </div>
            </ToolOutputCard>
        );
    }

    if (!integration) {
        return (
            <ToolOutputCard
                className="border-destructive/20 bg-destructive/5"
                header={
                    <div className="flex items-center gap-2 text-destructive">
                        <XCircle className="h-4 w-4" />
                        <span className="text-sm font-medium">Integration not found</span>
                    </div>
                }
            >
                <p className="text-sm text-muted-foreground">
                    The requested integration "{integrationId}" is not available in the registry.
                </p>
            </ToolOutputCard>
        );
    }

    const isApiKey = integration.authType === 'APIKEY';
    const isOAuth = integration.authType === 'OAUTH_MCP';
    const isCompleted = !!output?.status;
    const isConfigured = output?.status === 'INTEGRATION_CONFIGURED';
    const isCancelled = output?.status === 'INTEGRATION_CANCELLED';

    // Handle API key form submission
    const handleApiKeySubmit = async (data: FormData) => {
        setErrors([]);

        // Validate required fields
        const requirements = integration.requirements || [];
        const validationErrors: string[] = [];

        for (const req of requirements) {
            if (!data[req.envKey]) {
                validationErrors.push(`${req.name} is required`);
            }
        }

        if (validationErrors.length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await createConnection(projectId, {
                integrationId: integration.id,
                credentials: data,
            });

            if (response.success) {
                // Sync env vars
                await syncProjectEnv(projectId);

                // Notify agent of success
                await addToolOutput({
                    toolCallId,
                    tool: 'request_setup_integration',
                    output: {
                        status: 'INTEGRATION_CONFIGURED',
                        integrationId: integration.id,
                        integrationName: integration.name,
                    },
                });

                sendMessage();
            } else {
                setErrors([response.error || 'Failed to configure integration']);
                setIsSubmitting(false);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'An unexpected error occurred';
            setErrors([message]);
            setIsSubmitting(false);
        }
    };

    // Handle OAuth success callback
    const handleOAuthSuccess = async () => {
        setIsSubmitting(true);

        try {
            // Sync env vars
            await syncProjectEnv(projectId);

            // Notify agent of success
            await addToolOutput({
                toolCallId,
                tool: 'request_setup_integration',
                output: {
                    status: 'INTEGRATION_CONFIGURED',
                    integrationId: integration.id,
                    integrationName: integration.name,
                },
            });

            sendMessage();
        } catch (error) {
            console.error('OAuth completion error:', error);
            toast.error('Failed to complete integration setup');
            setIsSubmitting(false);
        }
    };

    // Handle cancel
    const handleCancel = async () => {
        await addToolOutput({
            toolCallId,
            tool: 'request_setup_integration',
            output: {
                status: 'INTEGRATION_CANCELLED',
                integrationId: integration.id,
            },
        });

        sendMessage();
    };

    // 2. Completed State (Success or Cancelled)
    if (isCompleted) {
        return (
            <ToolOutputCard
                className={cn(
                    "transition-all duration-200",
                    isConfigured
                        ? "bg-background/80 border-border/60 hover:border-emerald-500/30 hover:bg-emerald-50/10"
                        : "opacity-80"
                )}
                header={
                    <div className="flex items-center justify-between w-full py-1">
                        <div className="flex items-center gap-3">
                            <IntegrationLogo
                                integrationId={integration.id}
                                name={integration.name}
                                size="sm"
                                className={cn(isConfigured ? "grayscale-0" : "grayscale")}
                            />
                            <div className="flex-1 min-w-0 flex items-center gap-2">
                                <span className={cn("text-sm font-medium text-foreground", isCancelled && "text-muted-foreground line-through")}>
                                    {integration.name}
                                </span>
                            </div>
                        </div>
                        {isConfigured && (
                            <div className="flex items-center text-emerald-600 dark:text-emerald-500 text-xs font-medium gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Connected
                            </div>
                        )}
                        {isCancelled && (
                            <div className="flex items-center text-muted-foreground text-xs font-medium gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border">
                                <XCircle className="h-3.5 w-3.5" />
                                Cancelled
                            </div>
                        )}
                    </div>
                }
            />
        );
    }

    // 3. Active Input State
    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(handleApiKeySubmit)}>
                <ToolOutputCard
                    className="py-2"
                    header={
                        <div className="flex items-center gap-3">
                            <IntegrationLogo
                                integrationId={integration.id}
                                name={integration.name}
                                size="sm"
                            />
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-medium">Connect {integration.name}</h3>
                                    <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground">
                                        Setup Required
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                    {integration.description}
                                </p>
                            </div>
                        </div>
                    }
                    footer={
                        <div className="flex items-center justify-end w-full gap-3 pt-1">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleCancel}
                                disabled={isStreaming || !isLastMessage || isSubmitting}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                Cancel
                            </Button>

                            {isApiKey && (
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={isSubmitting || isStreaming || !isLastMessage}
                                    className="min-w-[100px]"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="h-3 w-3 animate-spin mr-2" />
                                            Connecting
                                        </>
                                    ) : (
                                        "Connect"
                                    )}
                                </Button>
                            )}
                        </div>
                    }
                >
                    <div className="space-y-4">
                        {isApiKey ? (
                            <div className="grid gap-4">
                                {integration.requirements?.map((req) => (
                                    <FormField
                                        key={req.envKey}
                                        control={form.control}
                                        name={req.envKey}
                                        disabled={isSubmitting || !isLastMessage}
                                        render={({ field }) => (
                                            <FormItem className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <FormLabel className="text-xs font-medium text-foreground">
                                                        {req.name}
                                                    </FormLabel>
                                                    {req.helpUrl && (
                                                        <a
                                                            href={req.helpUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-[10px] items-center gap-1 text-muted-foreground hover:text-primary flex transition-colors"
                                                        >
                                                            Where is this? <ExternalLink className="h-2.5 w-2.5" />
                                                        </a>
                                                    )}
                                                </div>
                                                <FormControl>
                                                    <PasswordInput
                                                        className="h-9 bg-background/50 focus:bg-background transition-colors"
                                                        placeholder={`Enter your ${req.name}`}
                                                        {...field}
                                                        value={field.value || ''}
                                                        disabled={isSubmitting || !isLastMessage}
                                                    />
                                                </FormControl>
                                                <FormMessage className="text-[11px]" />
                                            </FormItem>
                                        )}
                                    />
                                ))}

                                {errors.length > 0 && (
                                    <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive flex gap-2 items-start">
                                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                        <div className="space-y-1">
                                            {errors.map((e, i) => (
                                                <p key={i} className="text-xs font-medium">{e}</p>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : isOAuth ? (
                            <div className="py-2 space-y-4">
                                <div className="p-3 bg-muted/30 rounded-md border border-border/50">
                                    <div className="flex gap-3">
                                        <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            By connecting your account, you allow Vibe to access your {integration.name} resources as defined by the integration permissions.
                                        </p>
                                    </div>
                                </div>
                                <OAuthConnectButton
                                    integration={integration}
                                    projectId={projectId}
                                    onSuccess={handleOAuthSuccess}
                                    className="w-full h-9 shadow-sm"
                                >
                                    Connect with {integration.name}
                                </OAuthConnectButton>
                            </div>
                        ) : null}
                    </div>
                </ToolOutputCard>
            </form>
        </Form>
    );
}
