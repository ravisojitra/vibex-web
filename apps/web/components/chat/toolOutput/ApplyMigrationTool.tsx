"use client";

import { ToolOutputCard } from "./ToolOutputCard";
import { Database, Check, AlertCircle, Code, Loader2, Clock } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ToolState } from "@vibex/types/chat";

interface ApplyMigrationToolProps {
  status: "success" | "error" | "pending";
  state?: ToolState;
  migrationName?: string;
  sql?: string;
  description?: string;
  message?: string;
  error?: string;
}

export function ApplyMigrationTool({
  state,
  status,
  migrationName,
  sql,
  description,
  message,
  error,
}: ApplyMigrationToolProps) {
  const [showSql, setShowSql] = useState(false);

  // Determine the display state based on state + status combination
  const isStreaming = state === "input-streaming";
  const isExecuting = state === "input-available" && status === "pending";
  const isComplete = state === "output-available";
  const isSuccess = isComplete && status === "success";
  const isError = isComplete && status === "error";

  console.log({
    isStreaming,
    isExecuting,
    isComplete,
    isSuccess,
    isError,
    sql,
    description,
    message, error
  })
  const getStatusIcon = () => {
    if (isStreaming) {
      return <Loader2 className="h-4 w-4 text-muted-foreground animate-spin" />;
    }
    if (isExecuting) {
      return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
    }
    if (isSuccess) {
      return <Check className="h-4 w-4 text-green-500" />;
    }
    if (isError) {
      return <AlertCircle className="h-4 w-4 text-destructive" />;
    }
    return <Database className="h-4 w-4 text-muted-foreground" />;
  };

  const getStatusColor = () => {
    if (isStreaming) return "text-muted-foreground";
    if (isExecuting) return "text-blue-500";
    if (isSuccess) return "text-green-500";
    if (isError) return "text-destructive";
    return "text-muted-foreground";
  };

  const getStatusText = () => {
    if (isStreaming) return "Preparing Migration...";
    if (isExecuting) return "Applying Migration...";
    if (isSuccess) return "Migration Applied";
    if (isError) return "Migration Failed";
    return "Migration Pending";
  };

  const getBorderColor = () => {
    if (isSuccess) return "border-l-green-500";
    if (isError) return "border-l-destructive";
    if (isExecuting) return "border-l-blue-500";
    return "border-l-muted-foreground/30";
  };

  return (
    <ToolOutputCard
      header={
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className={cn("text-sm font-medium", getStatusColor())}>
              {getStatusText()}
            </span>
          </div>
          {/* {migrationName && (
            <span className="text-xs text-muted-foreground font-mono bg-muted px-2 py-0.5 rounded">
              {migrationName}
            </span>
          )} */}
        </div>
      }
    >
      <div className={cn("space-y-3 border-l-2 pl-3", getBorderColor())}>
        {/* Description */}
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}

        {/* SQL Preview */}
        {sql && (
          <div className="space-y-2">
            <button
              onClick={() => setShowSql(!showSql)}
              className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Code className="h-3 w-3" />
              {showSql ? "Hide SQL" : "Show SQL"}
            </button>

            {showSql && (
              <pre className="p-3 rounded-md bg-muted text-xs overflow-x-auto font-mono border border-border max-h-48 overflow-y-auto">
                <code>{sql}</code>
              </pre>
            )}
          </div>
        )}

        {/* Executing state feedback */}
        {isExecuting && (
          <div className="flex items-center gap-2 p-2 rounded-md bg-blue-500/10 border border-blue-500/20">
            <Loader2 className="h-3 w-3 text-blue-500 animate-spin" />
            <p className="text-xs text-blue-600">Running SQL migration on database...</p>
          </div>
        )}

        {/* Success message */}
        {isSuccess && message && (
          <div className="flex items-center gap-2 p-2 rounded-md bg-green-500/10 border border-green-500/20">
            <Check className="h-3 w-3 text-green-500 flex-shrink-0" />
            <p className="text-xs text-green-600">{message}</p>
          </div>
        )}

        {/* Error message */}
        {isError && error && (
          <div className="flex items-start gap-2 p-2 rounded-md bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-3 w-3 text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">{error}</p>
          </div>
        )}

        {/* Streaming state feedback */}
        {isStreaming && (
          <div className="flex items-center gap-2 p-2 rounded-md bg-muted">
            <Clock className="h-3 w-3 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Generating migration SQL...</p>
          </div>
        )}
      </div>
    </ToolOutputCard>
  );
}
