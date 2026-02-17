"use client";

import { useCallback } from "react";
import { CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { GitIcon } from "@/constants/icons";
import { useGitHubConnection } from "@/hooks/use-github-connection";
import { GitHubConnectionSection } from "./github-connection-section";
import { GitHubTransferSection } from "./github-transfer-section";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";

interface GitHubPanelProps {
  projectId: string;
}

export function GitHubPanel({ projectId }: GitHubPanelProps) {
  const github = useGitHubConnection(projectId);

  const handleConnect = useCallback(() => {
    github.connectGitHub(`/project/${projectId}`);
  }, [github, projectId]);

  const handleTransfer = useCallback(async () => {
    if (!github.selectedOrganization) {
      toast.error("Please select an organization");
      return;
    }

    try {
      await github.transferToUser(github.selectedOrganization);

      toast.success("Repository pushed to your GitHub!", {
        description: `Successfully created repository in ${github.selectedOrganization}`,
      });
    } catch (error) {
      toast.error("Failed to push to GitHub", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [github, projectId]);

  const handleDisconnect = useCallback(async () => {
    const confirmed = window.confirm(
      "Disconnect GitHub? Your repositories will remain in your account, but you won't be able to sync changes from here."
    );

    if (!confirmed) return;

    try {
      const result = await github.disconnectGitHub();
      toast.success("GitHub disconnected", {
        description: result?.message || "Your repositories remain in your account.",
      });
    } catch (error) {
      toast.error("Failed to disconnect", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [github, projectId]);

  // Loading state
  if (github.isConnecting) {
    return (
      <CardContent className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    );
  }

  // Determine which section to show
  const showConnectionSection = !github.connected;
  const showTransferSection = github.connected && !github.transferred;
  const showSyncSection = github.connected && github.transferred;

  return (
    <>
      <div className="flex items-center justify-between">
        {github.connected && (
          <div className="flex items-center gap-2 mb-3">
            Connected Account:
            <span className="text-xs text-muted-foreground">
              @{github.username}
            </span>
          </div>
        )}
      </div>

      {/* Connection Section */}
      {showConnectionSection && (
        <GitHubConnectionSection
          connected={github.connected}
          username={github.username}
          isConnecting={github.isConnecting}
          connectionError={github.connectionError}
          onConnect={handleConnect}
        />
      )}

      {/* Transfer Section */}
      {showTransferSection && (
        <GitHubTransferSection
          installations={github.installations}
          selectedOrganization={github.selectedOrganization}
          isLoadingInstallations={github.isLoadingInstallations}
          isTransferring={github.isTransferring}
          transferError={github.transferError}
          onSelectOrganization={github.setSelectedOrganization}
          onTransfer={handleTransfer}
        />
      )}

      {/* Sync Section */}
      {showSyncSection && github.repoUrl && (
        <a
          href={github.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-lg border border-[var(--github-panel-border)] bg-[var(--github-panel-bg)] p-4 hover:bg-accent transition-colors group"
        >
          <GitIcon size={20} />
          <span className="text-sm font-medium text-foreground flex-1 group-hover:text-primary">
            {github.repoUrl.replace("https://github.com/", "")}
          </span>
          <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
        </a>
      )}

      {/* Disconnect Button */}
      {github.connected && (
        <>
          <Separator className="my-4" />
          <Button
            variant="ghost"
            size="lg"
            onClick={handleDisconnect}
            disabled={github.isDisconnecting}
            className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            {github.isDisconnecting ? "Disconnecting..." : "Disconnect GitHub"}
          </Button>
        </>
      )}
    </>);
}
