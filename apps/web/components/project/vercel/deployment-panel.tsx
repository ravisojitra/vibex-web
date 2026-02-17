"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Globe,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { DeploymentLogs } from "./deployment-logs";

// Import the return type of useVercelDeployment
type DeploymentState = ReturnType<typeof import("@/hooks/use-vercel-deployment").useVercelDeployment>;

interface DeploymentPanelProps {
  projectName?: string;
  deploymentState: DeploymentState;
  onClose?: () => void;
}

export function DeploymentPanel({
  projectName = "Project",
  deploymentState,
  onClose,
}: DeploymentPanelProps) {
  const [token, setToken] = useState("");
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Destructure deployment state from props
  const {
    deploymentUrl,
    status,
    lastDeployedAt,
    isDeploying,
    isSavingToken,
    error,
    needsToken,
    connected,
    checkConnection,
    saveToken,
    fetchDeploymentStatus,
    resetTokenRequirement,
    logs,
    isStreamingLogs,
    logsError,
    hasLogErrors,
    firstErrorIndex,
    deployWithLogs,
    redeployWithLogs,
    clearLogs,
  } = deploymentState;

  const [isInitializing, setIsInitializing] = useState(true);
  const initRef = useRef(false);

  // Initialize only once when component mounts
  useEffect(() => {
    if (initRef.current) return;

    const initialize = async () => {
      await checkConnection();
      await fetchDeploymentStatus();
      setIsInitializing(false);
      initRef.current = true;
    };

    initialize();
  }, [checkConnection, fetchDeploymentStatus]);

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setTokenError("Please enter your Vercel token");
      return;
    }

    setTokenError(null);
    const success = await saveToken(token);

    if (success) {
      setToken("");
      resetTokenRequirement();
      toast.success("Vercel Connected!");

      // Auto-deploy
      setTimeout(() => {
        clearLogs();
        deployWithLogs();
      }, 300);
    } else {
      setTokenError("Invalid or expired token");
    }
  };

  const handleDeploy = async () => {
    clearLogs();
    await deployWithLogs();
  };

  const handleRedeploy = async () => {
    clearLogs();
    await redeployWithLogs();
  };

  const formatRelativeTime = (dateString: string | null) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return "Just now";
    if (diffInSeconds < 3600)
      return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400)
      return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  // LOADING STATE
  if (isInitializing) {
    return (
      <div className="w-[420px] h-[220px] flex items-center justify-center p-4">
        <div className="flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Checking deployment status...
          </p>
        </div>
      </div>
    );
  }

  // TOKEN INPUT STATE
  if (!connected || needsToken) {
    return (
      <div className="w-[420px] p-4">
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold">Connect Vercel</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Enter your Personal Access Token to deploy
            </p>
          </div>

          <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-3 space-y-2">
            <p className="text-xs font-medium text-blue-900 dark:text-blue-100">
              Get your token:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-xs text-blue-800 dark:text-blue-200">
              <li>
                <a
                  href="https://vercel.com/account/tokens"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline font-medium inline-flex items-center gap-1"
                >
                  Visit Vercel Tokens
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>Create a new token</li>
              <li>Copy and paste below</li>
            </ol>
          </div>

          <form onSubmit={handleTokenSubmit} className="space-y-3">
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="xxxxxxxxxxxx"
                className="w-full px-3 py-2 pr-16 border rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                disabled={isSavingToken}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                disabled={isSavingToken}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {(tokenError || error) && (
              <div className="flex items-start gap-2 rounded bg-destructive/10 p-2 text-xs text-destructive">
                <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                <p>{tokenError || error}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSavingToken}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSavingToken || !token.trim()}
                className="flex-1"
              >
                {isSavingToken ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Connecting
                  </>
                ) : (
                  "Connect & Deploy"
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // DEPLOYING STATE - Show ONLY logs
  if (isDeploying || isStreamingLogs) {
    return (
      <div className="w-[420px] p-4 text-primary">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin" />
            <div>
              <h3 className="text-md font-semibold">Deploying to Vercel</h3>
              <p className="text-xs text-muted-foreground">
                Building your project...
              </p>
            </div>
          </div>

          <DeploymentLogs
            logs={logs}
            isStreaming={isStreamingLogs}
            status={status}
            error={logsError || error || null}
            hasErrors={hasLogErrors}
            firstErrorIndex={firstErrorIndex}
          />
        </div>
      </div>
    );
  }

  // ERROR STATE - Show error with retry
  if (status === "ERROR") {
    return (
      <div className="w-[420px] p-4 text-primary">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <h3 className="text-md font-semibold">Deployment Failed</h3>
              <p className="text-xs text-muted-foreground">
                {error || "An error occurred during deployment"}
              </p>
            </div>
          </div>

          {logs.length > 0 && (
            <DeploymentLogs
              logs={logs}
              isStreaming={false}
              status={status}
              error={logsError || error || null}
              hasErrors={hasLogErrors}
              firstErrorIndex={firstErrorIndex}
            />
          )}

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Close
            </Button>
            <Button
              onClick={handleDeploy}
              className="flex-1"
            >
              <RotateCcw className="h-4 w-4" />
              Retry Deployment
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // SUCCESS STATE - Show preview and deployed URL
  if (deploymentUrl && status === "READY") {
    return (
      <div className="w-[420px] p-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <h3 className="text-md font-semibold">Deployed Successfully</h3>
              <p className="text-xs text-muted-foreground">
                Updated {formatRelativeTime(lastDeployedAt)}
              </p>
            </div>
          </div>

          {/* Deployed URL */}
          <div className="rounded-lg space-y-1">
            <p className="text-xs font-medium">Deployment URL:</p>
            <a
              href={deploymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-xs  hover:underline font-mono break-all"
            >
              {deploymentUrl.replace("https://", "")}
            </a>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              asChild
              className="flex-1"
            >
              <a
                href={deploymentUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-4 w-4" />
                Visit Site
              </a>
            </Button>
            <Button
              onClick={handleRedeploy}
              className="flex-1"
            >
              <RefreshCw className="h-4 w-4" />
              Redeploy
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // NOT DEPLOYED STATE - Show deploy button
  return (
    <div className="w-[420px] p-4 text-primary">
      <div className="text-center py-8">
        <h3 className="text-lg font-semibold">Deploy to Vercel</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Deploy {projectName} with a single click
        </p>
        <Button onClick={handleDeploy} size="lg">
          <Globe className="h-4 w-4" />
          Deploy Now
        </Button>
      </div>
    </div>
  );
}
