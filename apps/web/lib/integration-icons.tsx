"use client";

import { Linear, DiscordIcon, Notion, LogoAnthropic, Firecrawl, Resend, OpenAI, Stripe, Twilio, Dodopayments } from "@/constants/icons";
import { Plug } from "lucide-react";

// Map integration IDs to their icon components
// Add new integrations here as they become available
const INTEGRATION_ICON_MAP: Record<string, React.ComponentType<{ size?: number }>> = {
  linear: Linear,
  discord: DiscordIcon,
  notion: Notion,
  anthropic: LogoAnthropic,
  firecrawl: Firecrawl,
  resend: Resend,
  openai: OpenAI,
  stripe: Stripe,
  twilio: Twilio,
  dodopayments: Dodopayments
  // Add more integrations as icons become available:
  // notion: NotionIcon,
  // slack: SlackIcon,
  // github: GithubIcon,
};

interface IntegrationIconProps {
  integrationId: string;
  size?: number;
  className?: string;
}

/**
 * Get the icon component for an integration by its ID
 * Falls back to a generic Plug icon if no specific icon exists
 */
export function getIntegrationIcon(integrationId: string): React.ComponentType<{ size?: number }> | null {
  const normalizedId = integrationId.toLowerCase();
  return INTEGRATION_ICON_MAP[normalizedId] || null;
}

/**
 * Check if an integration has a custom icon
 */
export function hasIntegrationIcon(integrationId: string): boolean {
  return integrationId.toLowerCase() in INTEGRATION_ICON_MAP;
}

/**
 * Extract integration ID from a tool name (e.g., "linear_create_issue" -> "linear")
 */
export function getIntegrationIdFromToolName(toolName: string): string {
  const parts = toolName.split("_");
  return parts[0]?.toLowerCase() || "";
}

/**
 * Render the appropriate icon for an integration
 * Uses custom icon if available, otherwise returns null for fallback handling
 */
export function IntegrationIcon({ integrationId, size = 16, className }: IntegrationIconProps) {
  const IconComponent = getIntegrationIcon(integrationId);

  if (IconComponent) {
    return (
      <span className={className}>
        <IconComponent size={size} />
      </span>
    );
  }

  // Return generic plug icon as fallback
  return <Plug className={className} size={size} />;
}
