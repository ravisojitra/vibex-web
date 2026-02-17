"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExternalLink, Monitor, MousePointer2, RefreshCw, Smartphone, Tablet } from "lucide-react";
import React, { useCallback } from "react";
import { usePreviewActions, usePreviewDevice, usePreviewNavigation, useVisualInspector } from "@/stores/preview-store";
import { cn } from "@/lib/utils";

interface ActionButtonsProps {
  projectId: string;
}

export function ActionButtons({
  projectId
}: ActionButtonsProps) {
  const { refreshIframe, hardRefresh } = usePreviewActions();
  const {
    openInNewTab
  } = usePreviewNavigation();
  const { deviceSize, setDeviceSize } = usePreviewDevice();
  const { isEnabled: isInspectorActive, toggle: toggleInspector } = useVisualInspector();

  // Refresh iframe (soft refresh)
  const onRefresh = useCallback(() => {
    refreshIframe();
  }, [refreshIframe]);

  // Hard refresh (restart sandbox)
  const onHardRefresh = useCallback(async () => {
    await hardRefresh(projectId);
  }, [hardRefresh, projectId]);

  const deviceIcons: Record<"desktop" | "tablet" | "mobile", React.ReactNode> = {
    desktop: <Monitor className="h-[14px] w-[14px]" />,
    tablet: <Tablet className="h-[14px] w-[14px]" />,
    mobile: <Smartphone className="h-[14px] w-[14px]" />,
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        size="icon"
        variant="ghost"
        onClick={toggleInspector}
        className={cn(
          "h-5 w-5",
          isInspectorActive && "bg-primary/10 text-primary"
        )}
        title={isInspectorActive ? "Disable visual inspector" : "Enable visual inspector"}
      >
        <MousePointer2 className="h-[14px] w-[14px]" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="h-5 w-5"
            title="Refresh"
          >
            <RefreshCw className="h-[14px] w-[14px]" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={onRefresh}>
            <RefreshCw className="mr-2 h-4 w-4" />
            <span>Refresh</span>
          </DropdownMenuItem>
          {onHardRefresh && (
            <DropdownMenuItem onClick={onHardRefresh}>
              <RefreshCw className="mr-2 h-4 w-4" />
              <span>Hard Refresh (Restart App)</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        size="icon"
        variant="ghost"
        onClick={openInNewTab}
        className="h-5 w-5"
        title="Open in new tab"
      >
        <ExternalLink className="h-[14px] w-[14px]" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="h-5 w-5 focus-visible:ring-0" title="Change device size">
            {deviceIcons[deviceSize]}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => setDeviceSize("desktop")}>
            <Monitor className="mr-2 h-4 w-4" />
            <span>Desktop</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeviceSize("tablet")}>
            <Tablet className="mr-2 h-4 w-4" />
            <span>Tablet</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeviceSize("mobile")}>
            <Smartphone className="mr-2 h-4 w-4" />
            <span>Mobile</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}