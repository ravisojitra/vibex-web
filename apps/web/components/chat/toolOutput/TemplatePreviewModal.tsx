"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, Sun, Moon, TrendingUp, Activity, Target } from "lucide-react";
import type { DesignTemplateWithColors } from "@/types/chat";

interface TemplatePreviewModalProps {
  template: DesignTemplateWithColors | null;
  isOpen: boolean;
  onClose: () => void;
  onUse?: (template: DesignTemplateWithColors) => void;
}

export function TemplatePreviewModal({
  template,
  isOpen,
  onClose,
  onUse,
}: TemplatePreviewModalProps) {
  const [isDark, setIsDark] = useState(false);

  if (!template) return null;

  const colors = isDark && template.darkColors ? template.darkColors : template.colors;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="!max-w-[95vw] !max-h-[95vh] p-0 gap-0 overflow-hidden"
        style={{ backgroundColor: colors.background }}
      >
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b" style={{ borderColor: colors.border }}>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle style={{ color: colors.foreground }}>
                {template.websiteUrl}
              </DialogTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsDark(!isDark)}
                className="gap-2"
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                {isDark ? 'Light' : 'Dark'}
              </Button>
              {onUse && <Button size="sm" onClick={() => onUse(template)}>
                Use This Template
              </Button>}
            </div>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="flex h-[calc(95vh-120px)] overflow-hidden">
          {/* Color Palette Sidebar */}
          <div
            className="w-64 p-6 border-r overflow-y-auto"
            style={{
              borderColor: colors.border,
              backgroundColor: colors.card,
            }}
          >
            <h3
              className="font-semibold text-sm mb-4"
              style={{ color: colors.cardForeground }}
            >
              Color Palette
            </h3>

            <div className="space-y-4">
              <ColorItem label="Primary" color={colors.primary} text={colors.primaryForeground} />
              <ColorItem label="Secondary" color={colors.secondary} text={colors.secondaryForeground} />
              <ColorItem label="Background" color={colors.background} text={colors.foreground} />
              <ColorItem label="Card" color={colors.card} text={colors.cardForeground} />
              <ColorItem label="Accent" color={colors.accent} text={colors.accentForeground} />
              <ColorItem label="Muted" color={colors.muted} text={colors.mutedForeground} />
            </div>

            <div className="mt-6 pt-6 border-t" style={{ borderColor: colors.border }}>
              <h4 className="text-xs font-medium mb-2" style={{ color: colors.foreground }}>
                Tags
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {(template.metadata?.tags as string[])?.map((tag: string) => (
                  <span
                    key={tag}
                    className="px-2 py-1 rounded text-xs"
                    style={{
                      backgroundColor: colors.secondary,
                      color: colors.secondaryForeground,
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Preview Section */}
          <div
            className="flex-1 p-6 overflow-y-auto"
            style={{ backgroundColor: colors.background }}
          >
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Dashboard Header */}
              <div>
                <h1
                  className="text-2xl font-bold"
                  style={{ color: colors.foreground }}
                >
                  Dashboard
                </h1>
                <p className="text-sm mt-1" style={{ color: colors.mutedForeground }}>
                  Preview of your application with this design system
                </p>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-3 gap-4">
                <StatCard
                  title="Total Revenue"
                  value="$15,231.89"
                  change="+20.1%"
                  icon={<TrendingUp className="size-4" />}
                  colors={colors}
                />
                <StatCard
                  title="Subscriptions"
                  value="+2,350"
                  change="+180.1%"
                  icon={<Activity className="size-4" />}
                  colors={colors}
                />
                <StatCard
                  title="Active Users"
                  value="8,234"
                  change="+12.5%"
                  icon={<Target className="size-4" />}
                  colors={colors}
                />
              </div>

              {/* Forms Section */}
              <div
                className="rounded-lg border p-6 space-y-4"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
                <h3
                  className="text-lg font-semibold"
                  style={{ color: colors.cardForeground }}
                >
                  Create an account
                </h3>
                <p className="text-sm" style={{ color: colors.mutedForeground }}>
                  Enter your email below to create your account
                </p>

                <div className="space-y-3">
                  <div>
                    <label
                      className="text-sm font-medium block mb-1.5"
                      style={{ color: colors.cardForeground }}
                    >
                      Email
                    </label>
                    <input
                      type="email"
                      placeholder="m@example.com"
                      className="w-full px-3 py-2 rounded-md text-sm"
                      style={{
                        backgroundColor: colors.background,
                        color: colors.foreground,
                        border: `1px solid ${colors.border}`,
                      }}
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      className="flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: colors.primary,
                        color: colors.primaryForeground,
                      }}
                    >
                      Continue
                    </button>
                    <button
                      className="flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: colors.secondary,
                        color: colors.secondaryForeground,
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>

              {/* Additional UI Elements */}
              <div className="grid grid-cols-2 gap-4">
                <div
                  className="rounded-lg border p-4"
                  style={{
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <h4
                      className="font-medium text-sm"
                      style={{ color: colors.cardForeground }}
                    >
                      Progress
                    </h4>
                    <span
                      className="text-xs"
                      style={{ color: colors.mutedForeground }}
                    >
                      75%
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: colors.muted }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ backgroundColor: colors.primary, width: '75%' }}
                    />
                  </div>
                </div>

                <div
                  className="rounded-lg border p-4"
                  style={{
                    backgroundColor: colors.accent,
                    borderColor: colors.border,
                  }}
                >
                  <h4
                    className="font-medium text-sm mb-1"
                    style={{ color: colors.accentForeground }}
                  >
                    Accent Card
                  </h4>
                  <p
                    className="text-xs"
                    style={{ color: colors.accentForeground, opacity: 0.8 }}
                  >
                    This demonstrates accent colors
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  change: string;
  icon: React.ReactNode;
  colors: DesignTemplateWithColors['colors'];
}

function StatCard({ title, value, change, icon, colors }: StatCardProps) {
  return (
    <div
      className="rounded-lg border p-4 space-y-2"
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: colors.mutedForeground }}>
          {title}
        </span>
        <div style={{ color: colors.mutedForeground }}>{icon}</div>
      </div>
      <div>
        <div className="text-xl font-bold" style={{ color: colors.cardForeground }}>
          {value}
        </div>
        <p className="text-xs" style={{ color: colors.primary }}>
          {change} from last month
        </p>
      </div>
    </div>
  );
}

interface ColorItemProps {
  label: string;
  color: string;
  text: string;
}

function ColorItem({ label, color, text }: ColorItemProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium opacity-70">{label}</span>
        <span className="text-xs font-mono">{color}</span>
      </div>
      <div
        className="h-10 rounded-md border flex items-center justify-center text-xs font-medium"
        style={{ backgroundColor: color, color: text }}
      >
        Aa
      </div>
    </div>
  );
}
