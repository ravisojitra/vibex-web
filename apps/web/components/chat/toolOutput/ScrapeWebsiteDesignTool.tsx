"use client";
import { ChatMessage, DesignTemplate, DesignTemplateWithColors } from "@/types/chat";
import { UseChatHelpers } from "@ai-sdk/react";
import { TemplateCard } from "./TemplateCard";
import { useEffect, useState } from "react";
import { parseDesignTemplates } from "@/lib/design-templates";
import { TemplatePreviewModal } from "./TemplatePreviewModal";
import { Button } from "@/components/ui/button";

interface ScrapeWebsiteDesignToolProps {
    websiteUrl: string;
    designSystem: DesignTemplate;
    sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
}

export const ScrapeWebsiteDesignTool = ({
    websiteUrl,
    designSystem,
    sendMessage,
}: ScrapeWebsiteDesignToolProps) => {
    const [parsedDesignSystem, setParsedDesignSystem] = useState<DesignTemplateWithColors>();
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [previewTemplate, setPreviewTemplate] = useState<DesignTemplateWithColors | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (designSystem) {
            const parsed = parseDesignTemplates([designSystem]);
            setParsedDesignSystem(parsed[0]);
        }
    }, [designSystem]);

    const handleTemplatePreview = (template: DesignTemplateWithColors) => {
        setPreviewTemplate(template);
        setIsPreviewOpen(true);
    };

    const handleProceed = () => {
        if (!sendMessage || !parsedDesignSystem) return;

        setIsSubmitting(true);
        sendMessage({
            role: "user",
            parts: [
                {
                    type: "text",
                    text: `Proceed with this design system.`,
                },
            ],
        });
        setIsSubmitting(false);
    };

    return (
        <>
            {websiteUrl && !designSystem && (
                <div>
                    <h1>Scraping website design...</h1>
                </div>
            )}
            {parsedDesignSystem && (
                <TemplateCard
                    key={designSystem.id}
                    template={parsedDesignSystem}
                    onPreview={handleTemplatePreview}
                    footer={
                        <div className="flex justify-end">
                            <Button
                                onClick={handleProceed}
                                disabled={isSubmitting || !sendMessage}
                                className="w-full sm:w-auto"
                            >
                                {isSubmitting ? "Proceeding..." : "Proceed with this design system"}
                            </Button>
                        </div>
                    }
                />
            )}
            <TemplatePreviewModal
                template={previewTemplate}
                isOpen={isPreviewOpen}
                onClose={() => setIsPreviewOpen(false)}
            />
        </>
    );
};