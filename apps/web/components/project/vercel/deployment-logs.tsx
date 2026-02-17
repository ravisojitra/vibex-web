"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Terminal,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  DeploymentLogEntry,
  DeploymentStatus,
  DeploymentLogLevel,
} from "@/types/vercel";

interface DeploymentLogsProps {
  logs: DeploymentLogEntry[];
  isStreaming: boolean;
  status: DeploymentStatus;
  error: string | null;
  hasErrors: boolean;
  firstErrorIndex: number | null;
}

// Color mapping for log levels
const levelColors: Record<DeploymentLogLevel, string> = {
  info: "text-zinc-400",
  warning: "text-yellow-500",
  error: "text-red-500",
  success: "text-green-500",
  debug: "text-blue-400",
};

const levelBgColors: Record<DeploymentLogLevel, string> = {
  info: "",
  warning: "bg-yellow-500/5",
  error: "bg-red-500/10",
  success: "bg-green-500/5",
  debug: "",
};

export function DeploymentLogs({
  logs,
  isStreaming,
  status,
  error,
  hasErrors,
  firstErrorIndex,
}: DeploymentLogsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  // Scroll to first error when it appears
  useEffect(() => {
    if (firstErrorIndex !== null && firstErrorIndex >= 0 && scrollRef.current) {
      const errorElement = scrollRef.current.querySelector(
        `[data-log-index="${firstErrorIndex}"]`
      );
      errorElement?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [firstErrorIndex]);

  // Handle manual scroll - disable auto-scroll when user scrolls up
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isAtBottom =
      target.scrollHeight - target.scrollTop <= target.clientHeight + 50;
    setAutoScroll(isAtBottom);
  }, []);

  // Copy logs to clipboard
  const copyLogs = async () => {
    const logText = logs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join("\n");

    await navigator.clipboard.writeText(logText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Format timestamp for display
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString("en-US", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden bg-[#0a0a0a] dark:bg-[#0a0a0a]">
      {/* Header with copy button */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/50 bg-[#111111]">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Terminal className="h-3 w-3" />
          <span>Terminal Output</span>
          {isStreaming && (
            <span className="flex items-center gap-1 text-blue-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
              </span>
              Live
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
          onClick={(e) => {
            e.stopPropagation();
            copyLogs();
          }}
          disabled={logs.length === 0}
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 mr-1" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3 mr-1" />
              Copy
            </>
          )}
        </Button>
      </div>

      {/* Log entries */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-[250px] overflow-y-auto p-3 font-mono text-xs"
        style={{ scrollbarGutter: "stable" }}
      >
        {logs.length === 0 ? (
          <div className="text-zinc-500 text-center py-4">
            {isStreaming ? "Waiting for logs..." : "No logs available"}
          </div>
        ) : (
          <div className="space-y-0.5">
            {logs.map((log, index) => (
              <div
                key={log.id}
                data-log-index={index}
                className={cn(
                  "flex gap-2 py-0.5 px-1 rounded",
                  levelBgColors[log.level],
                  log.level === "error" && "border-l-2 border-red-500 pl-2"
                )}
              >
                <span className="text-zinc-600 shrink-0 select-none">
                  {formatTime(log.timestamp)}
                </span>
                <span className={cn("break-all", levelColors[log.level])}>
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Error summary (if errors exist) */}
      {hasErrors && status === "ERROR" && (
        <div className="border-t border-border/50 p-3 bg-red-500/5">
          <div className="flex items-start gap-2 text-sm text-red-500">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Build Failed</p>
              <p className="text-xs text-red-400">
                {error || "Check the logs above for error details"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Success indicator */}
      {status === "READY" && !isStreaming && (
        <div className="border-t border-border/50 p-3 bg-green-500/5">
          <div className="flex items-center gap-2 text-sm text-green-500">
            <CheckCircle2 className="h-4 w-4" />
            <span className="font-medium">Build completed successfully</span>
          </div>
        </div>
      )}
    </div>
  );
}
