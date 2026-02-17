"use client";

import { GitIcon } from "@/constants/icons";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface GitHubConnectionSectionProps {
  connected: boolean;
  username: string | null;
  isConnecting: boolean;
  connectionError: string | null;
  onConnect: () => void;
}

export function GitHubConnectionSection({
  connected,
  username,
  isConnecting,
  connectionError,
  onConnect,
}: GitHubConnectionSectionProps) {
  if (connected) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-[var(--github-panel-border)] bg-[var(--github-panel-bg)] p-4">
        <CheckCircle2 className="h-5 w-5 text-[var(--github-success)]" />
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">GitHub Connected</p>
          <p className="text-xs text-muted-foreground">@{username}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <p className="text-sm">
          Connect your GitHub account to push this project to your repositories,
          sync changes automatically, and manage version control.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-start gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-[var(--github-success)] mt-0.5" />
          <span className="text-foreground">Push code to your GitHub</span>
        </div>
        <div className="flex items-start gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-[var(--github-success)] mt-0.5" />
          <span className="text-foreground">Sync changes automatically</span>
        </div>
        <div className="flex items-start gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-[var(--github-success)] mt-0.5" />
          <span className="text-foreground">Keep your repository private</span>
        </div>
      </div>

      <Button onClick={onConnect} disabled={isConnecting} className="w-full" size="lg">
        <GitIcon size={16} />
        {isConnecting ? "Connecting..." : "Connect GitHub"}
      </Button>

      {isConnecting && (
        <p className="text-xs text-muted-foreground text-center">
          A new window will open for authorization. Please complete the GitHub login process.
        </p>
      )}

      {connectionError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{connectionError}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
