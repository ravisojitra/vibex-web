"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { AskUserTool, ChatMessage } from "@/types/chat";
import { ToolOutputCard } from "./ToolOutputCard";

type Field = {
    id: string;
    label: string;
    type: 'checkbox' | 'radio' | 'select' | 'text' | 'textarea';
    options?: Array<{
        label: string;
        value: string;
    }>;
    placeholder?: string;
};

type FormData = Record<string, string | string[]>;

interface AskUserToolInputProps {
    title: string;
    fields: Field[];
    sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
    isLastMessage: boolean;
    isStreaming: boolean;
    addToolOutput: UseChatHelpers<ChatMessage>["addToolOutput"];
    toolCallId: string;
    output: AskUserTool["output"];
}

export const AskUserToolInput = ({
    title,
    fields: propFields,
    sendMessage,
    isLastMessage,
    addToolOutput,
    isStreaming,
    toolCallId,
    output,
}: AskUserToolInputProps) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fields = propFields.filter((field) => !!field.type && !!field.id && !!field.label);
    const defaultValues: FormData = {};
    fields.forEach((field) => {
        if (field.type === 'checkbox') {
            defaultValues[field.id] = [];
        } else {
            defaultValues[field.id] = '';
        }
    });

    const form = useForm<FormData>({
        defaultValues,
    });

    const onSubmit = async (data: FormData) => {
        if (!sendMessage) return;

        setIsSubmitting(true);

        // Generate markdown summary from form data
        const summaryParts: string[] = [];
        summaryParts.push(`## ${title}\n`);

        fields.forEach((field) => {
            const value = data[field.id];
            if (value === undefined || value === null) return;

            if (field.type === 'checkbox' && Array.isArray(value) && value.length > 0) {
                summaryParts.push(`**${field.label}:** ${value.join(', ')}\n`);
            } else if (field.type !== 'checkbox' && value && String(value).trim()) {
                summaryParts.push(`**${field.label}:** ${value}\n`);
            }
        });

        const summary = summaryParts.join('\n');

        await addToolOutput({
            toolCallId,
            tool: 'ask_user',
            output: { success: true, summary },
        });
        sendMessage();

        setIsSubmitting(false);
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-[14px]">
                <ToolOutputCard
                    header={
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm flex-1">{title}</p>
                            {output?.success && <p className="text-sm">Submitted</p>}
                        </div>
                    }
                    footer={!output?.success ? (
                        <div className="flex justify-end w-full">
                            <Button type="submit" size="sm" disabled={isSubmitting || !sendMessage || isStreaming}>
                                {isSubmitting ? "Submitting..." : "Submit"}
                            </Button>
                        </div>
                    ) : null}
                >
                    {!output?.success && <div className="flex flex-col gap-[14px] text-primary">
                        {fields.map((field, index) => (
                            <FormField
                                key={`${field.id}-${field.type}-${index}`}
                                control={form.control}
                                disabled={isSubmitting}
                                name={field.id}
                                rules={{
                                    required: field.type !== 'checkbox' ? `${field.label} is required` : false,
                                }}
                                render={({ field: formField }) => {
                                    if (field.type === 'text') {
                                        return (
                                            <FormItem>
                                                <FormLabel>{field.label}</FormLabel>
                                                <FormControl>
                                                    <Input
                                                        className="h-7 rounded-sm"
                                                        placeholder={field.placeholder}
                                                        {...formField}
                                                        value={formField.value as string}
                                                        disabled={isSubmitting}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        );
                                    }

                                    if (field.type === 'textarea') {
                                        return (
                                            <FormItem>
                                                <FormLabel>{field.label}</FormLabel>
                                                <FormControl>
                                                    <Textarea
                                                        placeholder={field.placeholder}
                                                        {...formField}
                                                        value={formField.value as string}
                                                        rows={4}
                                                        disabled={isSubmitting}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        );
                                    }

                                    if (field.type === 'checkbox' && field.options) {
                                        return (
                                            <FormItem className="gap-2">
                                                <FormLabel className="leading-[142%]">{field.label}</FormLabel>
                                                <div className="space-y-[6px]">
                                                    {field.options.map((option, index) => (
                                                        <div key={`${field.id}-${option.value}-${index}`} className="flex items-center space-x-2">
                                                            <Checkbox
                                                                id={`${field.id}-${option.value}`}
                                                                checked={(formField.value as string[] || []).includes(option.value)}
                                                                onCheckedChange={(checked) => {
                                                                    const currentValue = (formField.value as string[]) || [];
                                                                    if (checked) {
                                                                        formField.onChange([...currentValue, option.value]);
                                                                    } else {
                                                                        formField.onChange(currentValue.filter((v) => v !== option.value));
                                                                    }
                                                                }}
                                                                disabled={isSubmitting}
                                                            />
                                                            <label
                                                                htmlFor={`${field.id}-${option.value}`}
                                                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                                            >
                                                                {option.label}
                                                            </label>
                                                        </div>
                                                    ))}
                                                </div>
                                                <FormMessage />
                                            </FormItem>
                                        );
                                    }

                                    if (field.type === 'radio' && field.options) {
                                        return (
                                            <FormItem className="gap-2">
                                                <FormLabel className="leading-[142%]">{field.label}</FormLabel>
                                                <FormControl>
                                                    <RadioGroup
                                                        className="gap-[6px]"
                                                        value={formField.value as string}
                                                        onValueChange={formField.onChange}
                                                        disabled={isSubmitting}
                                                    >
                                                        {field.options.map((option, index) => (
                                                            <div key={`${field.id}-${option.value}-${index}`} className="flex items-center space-x-2">
                                                                <RadioGroupItem value={option.value} id={`${field.id}-${option.value}`} />
                                                                <label
                                                                    htmlFor={`${field.id}-${option.value}`}
                                                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                                                >
                                                                    {option.label}
                                                                </label>
                                                            </div>
                                                        ))}
                                                    </RadioGroup>
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        );
                                    }

                                    if (field.type === 'select' && field.options) {
                                        return (
                                            <FormItem>
                                                <FormLabel>{field.label}</FormLabel>
                                                <FormControl>
                                                    <Select
                                                        value={formField.value as string}
                                                        onValueChange={formField.onChange}
                                                        disabled={isSubmitting}
                                                    >
                                                        <SelectTrigger size="sm">
                                                            <SelectValue placeholder={field.placeholder || "Select an option"} />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {field.options?.filter(option => !!option.label && !!option.value)?.map((option, index) => (
                                                                <SelectItem key={`${field.id}-${option.value}-${index}`} value={option.value || option.label}>
                                                                    {option.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        );
                                    }

                                    return (
                                        <FormItem>
                                            <FormLabel>{field.label}</FormLabel>
                                            <FormControl>
                                                <Input disabled={isSubmitting} placeholder="Unsupported field type" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    );
                                }}
                            />
                        ))}
                    </div>}
                </ToolOutputCard>
            </form>
        </Form>
    );
};
