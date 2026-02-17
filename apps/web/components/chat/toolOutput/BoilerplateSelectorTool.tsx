"use client";

import { ReactNode, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "@/components/ui/form";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { ChatMessage } from "@/types/chat";
import { ToolOutputCard } from "./ToolOutputCard";
import { Brain, Palette, Rocket } from "lucide-react";
import { OptionSelectionCard } from "./OptionSelectionCard";

type FormData = {
    boilerplate: string;
};

interface BoilerplateOption {
    id: string;
    label: string;
    description: string;
    icon: ReactNode;
    features: string[];
    recommended?: boolean;
}

interface BoilerplateSelectorToolProps {
    message: string;
    sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
    isLastMessage: boolean;
}

const WEB_BOILERPLATE_OPTIONS: BoilerplateOption[] = [
    {
        id: 'ui-only',
        label: 'UI Only',
        description: 'Frontend-only application with no backend. Perfect for static sites, landing pages, or client-side apps.',
        icon: <Palette className="size-6 text-[#FF8073]" />,
        features: [
            'Next.js with App Router',
            'Shadcn UI components',
            'Tailwind CSS styling',
            'No backend/database',
        ],
        recommended: false,
    },
    {
        id: 'full-stack',
        label: 'Full Stack App',
        description: 'Complete application with frontend and backend. Includes database, authentication, and API routes.',
        icon: <Rocket className="size-6 text-[#FFC889]" />,
        features: [
            'Next.js full-stack setup',
            'PostgreSQL database',
            'Authentication ready',
            'API routes included',
        ],
        recommended: true,
    },
    {
        id: 'ai-app',
        label: 'AI Apps',
        description: 'Application with AI capabilities and integrations. Perfect for chatbots, AI tools, or ML-powered apps.',
        icon: <Brain className="size-6 text-[#BE8CFF]" />,
        features: [
            'AI SDK integration',
            'LLM provider setup',
            'Vector database support',
            'Full-stack foundation',
        ],
        recommended: false,
    },
];

export const BoilerplateSelectorTool = ({
    message,
    sendMessage,
    isLastMessage
}: BoilerplateSelectorToolProps) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<FormData>({
        defaultValues: {
            boilerplate: 'full-stack',
        },
    });

    const onSubmit = async (data: FormData) => {
        if (!sendMessage) return;

        setIsSubmitting(true);

        const selectedOption = WEB_BOILERPLATE_OPTIONS.find(opt => opt.id === data.boilerplate);

        sendMessage({
            role: "user",
            parts: [
                {
                    type: "text",
                    text: `I have selected the ${selectedOption?.label || data.boilerplate} boilerplate. Please proceed with initialization.`,
                },
            ],
        });
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-[14px]">
                <ToolOutputCard
                    header={<p className="text-sm">Select a Boilerplate</p>}
                    footer={isLastMessage ? (
                        <div className="flex justify-end w-full">
                            <Button type="submit" size="sm" disabled={isSubmitting || !sendMessage}>
                                {isSubmitting ? "Submitting..." : "Continue"}
                            </Button>
                        </div>
                    ) : <div className="flex justify-end w-full"><p className="text-sm">Submitted</p></div>}
                >
                    <div className="flex flex-col gap-[14px] text-primary">
                        <p className="text-sm">{message}</p>
                        <FormField
                            control={form.control}
                            name="boilerplate"
                            render={({ field }) => (
                                <FormItem>
                                    <FormControl>
                                        <RadioGroup
                                            disabled={!isLastMessage}
                                            value={field.value}
                                            onValueChange={field.onChange}
                                            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                                        >
                                            {WEB_BOILERPLATE_OPTIONS.map((option) => {
                                                const isSelected = field.value === option.id;
                                                return (
                                                    <OptionSelectionCard
                                                        key={option.id}
                                                        option={option}
                                                        isSelected={isSelected}
                                                        isLastMessage={isLastMessage}
                                                    />
                                                );
                                            })}
                                        </RadioGroup>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </ToolOutputCard>
            </form>
        </Form>
    );
};
