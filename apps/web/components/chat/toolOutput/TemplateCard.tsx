"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import type { DesignTemplateWithColors } from "@/types/chat";

interface TemplateCardProps {
  template: DesignTemplateWithColors;
  onUse?: (template: DesignTemplateWithColors) => void;
  onPreview: (template: DesignTemplateWithColors) => void;
  footer?: React.ReactNode;
}

export function TemplateCard({ template, onUse, onPreview, footer }: TemplateCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Card
      className="relative group transition-all duration-300 hover:shadow-lg hover:scale-[1.02] overflow-hidden"
      style={{ backgroundColor: template.colors.background }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <CardContent className="relative">
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold text-sm" style={{ color: template.colors.foreground }}>
                {template.websiteUrl}
              </h3>
            </div>
            <div className="flex gap-1">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: template.colors.primary }}
              />
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: template.colors.secondary }}
              />
            </div>
          </div>

          {/* Preview Section */}
          <div
            className="rounded-lg p-4 space-y-2"
            style={{ backgroundColor: template.colors.card }}
          >
            <div className="flex items-center justify-between">
              <div
                className="text-xs font-medium"
                style={{ color: template.colors.cardForeground }}
              >
                Amazing Website
              </div>
            </div>
            <div
              className="text-xs"
              style={{ color: template.colors.mutedForeground }}
            >
              Experience beautiful design with perfect colors and typography
            </div>
            <div className="flex gap-2 pt-2">
              <button
                className="px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
                style={{
                  backgroundColor: template.colors.primary,
                  color: template.colors.primaryForeground,
                }}
              >
                Get Started
              </button>
              <button
                className="px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
                style={{
                  backgroundColor: 'transparent',
                  color: template.colors.foreground,
                  border: `1px solid ${template.colors.border}`,
                }}
              >
                Learn More
              </button>
            </div>
          </div>
        </div>

        {/* Hover Overlay - only covers content area, not footer */}
        {isHovered && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center gap-2 p-4 animate-in fade-in duration-200 rounded-xl">
            <Button
              size="sm"
              variant="secondary"
              className="gap-2"
              onClick={() => onPreview(template)}
            >
              <Eye className="size-3.5" />
              Preview
            </Button>
            {onUse && !footer && <Button
              size="sm"
              onClick={() => onUse(template)}
            >
              Use This
            </Button>}
          </div>
        )}
      </CardContent>

      {/* Footer */}
      {footer && (
        <CardFooter className="border-t" style={{ borderColor: template.colors.border }}>
          {footer}
        </CardFooter>
      )}
    </Card>
  );
}
