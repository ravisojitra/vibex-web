"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Globe, Loader2 } from "lucide-react";
import { DeploymentPanel } from "./deployment-panel";
import { useVercelDeployment } from "@/hooks/use-vercel-deployment";
import { cn } from "@/lib/utils";

interface VercelDeployButtonProps {
  projectId: string;
  projectName?: string;
  className?: string;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "outline" | "ghost" | "secondary";
}

export function VercelDeployButton({
  projectId,
  projectName = "Project",
  className,
  size = "sm",
  variant = "outline",
}: VercelDeployButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Hoist deployment hook to parent so state persists
  const deploymentState = useVercelDeployment(projectId);

  const isDeploymentActive =
    deploymentState.isDeploying || deploymentState.isStreamingLogs;

  // Close panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        panelRef.current &&
        buttonRef.current &&
        !panelRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  return (
    <div className="relative">
      <Button
        ref={buttonRef}
        variant={variant}
        size={size}
        className={cn(className, isDeploymentActive && "animate-pulse")}
        onClick={() => setOpen(!open)}
      >
        {isDeploymentActive ? (
          <Loader2 className="h-2 w-2 animate-spin" />
        ) : (
          <Globe className="h-2 w-2" />
        )}
        <span className="hidden sm:inline">Publish</span>
      </Button>

      {/* Always mounted panel, controlled by visibility */}
      <div
        ref={panelRef}
        className={cn(
          "absolute right-0 top-full mt-2 z-50 transition-all duration-200",
          open
            ? "visible opacity-100 translate-y-0"
            : "invisible opacity-0 -translate-y-2 pointer-events-none"
        )}
      >
        <div className="rounded-lg border bg-card text-card-foreground shadow-md">
          <DeploymentPanel
            projectName={projectName}
            deploymentState={deploymentState}
            onClose={() => setOpen(false)}
          />
        </div>
      </div>
    </div>
  );
}
