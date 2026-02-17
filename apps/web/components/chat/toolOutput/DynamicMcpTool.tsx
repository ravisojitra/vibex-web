"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Plug,
  ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getIntegrationIcon, getIntegrationIdFromToolName, hasIntegrationIcon } from "@/lib/integration-icons";

interface McpOutputContent {
  type: string;
  text: string;
}

interface McpOutput {
  content?: McpOutputContent[];
  isError?: boolean;
}

interface DynamicMcpToolProps {
  toolName: string;
  input?: Record<string, unknown>;
  output?: McpOutput;
  error?: string;
  isLoading?: boolean;
}

// Parse MCP output content - extracts text from content array and parses JSON if possible
function parseMcpOutput(output?: McpOutput): unknown {
  if (!output?.content || output.content.length === 0) {
    return null;
  }

  // Get the first text content
  const textContent = output.content.find(c => c.type === "text");
  if (!textContent?.text) {
    return null;
  }

  // Try to parse as JSON
  try {
    return JSON.parse(textContent.text);
  } catch {
    // Return as plain text if not valid JSON
    return textContent.text;
  }
}

// Extract integration name from tool name (e.g., "linear_create_issue" -> "Linear")
function getIntegrationName(toolName: string): string {
  const parts = toolName.split("_");
  const first = parts[0];
  if (parts.length > 1 && first) {
    return first.charAt(0).toUpperCase() + first.slice(1);
  }
  return "Integration";
}

// Format tool name for display (e.g., "linear_create_issue" -> "Create Issue")
function formatToolAction(toolName: string): string {
  const parts = toolName.split("_");
  if (parts.length > 1) {
    return parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
  }
  return toolName;
}

// Render a value in a readable format
function renderValue(value: unknown, depth = 0): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground italic">null</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span className={value ? "text-green-500" : "text-red-500"}>
        {value.toString()}
      </span>
    );
  }

  if (typeof value === "number") {
    return <span className="text-blue-500">{value}</span>;
  }

  if (typeof value === "string") {
    if (value.length > 100 && depth > 0) {
      return <span className="text-amber-600 dark:text-amber-400">"{value.slice(0, 100)}..."</span>;
    }
    return <span className="text-amber-600 dark:text-amber-400">"{value}"</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="text-muted-foreground">[]</span>;
    }
    if (depth > 1) {
      return <span className="text-muted-foreground">[{value.length} items]</span>;
    }
    return (
      <div className="pl-3 border-l border-border/50">
        {value.slice(0, 5).map((item, i) => (
          <div key={i} className="flex items-start gap-1">
            <span className="text-muted-foreground text-[10px] w-4">{i}:</span>
            {renderValue(item, depth + 1)}
          </div>
        ))}
        {value.length > 5 && (
          <span className="text-muted-foreground text-[10px]">...and {value.length - 5} more</span>
        )}
      </div>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return <span className="text-muted-foreground">{"{}"}</span>;
    }
    if (depth > 1) {
      return <span className="text-muted-foreground">{`{${entries.length} keys}`}</span>;
    }
    return (
      <div className="pl-3 border-l border-border/50">
        {entries.slice(0, 8).map(([key, val]) => (
          <div key={key} className="flex items-start gap-1">
            <span className="text-purple-500 font-medium">{key}:</span>
            {renderValue(val, depth + 1)}
          </div>
        ))}
        {entries.length > 8 && (
          <span className="text-muted-foreground text-[10px]">...and {entries.length - 8} more</span>
        )}
      </div>
    );
  }

  return <span>{String(value)}</span>;
}

export function DynamicMcpTool({ toolName, input, output, error, isLoading: isLoadingProp }: DynamicMcpToolProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Parse the MCP output content
  const parsedOutput = parseMcpOutput(output);

  const isLoading = isLoadingProp ?? (!output && !error);
  const isSuccess = !!parsedOutput && !error && !output?.isError;
  const isError = !!error || output?.isError;

  const integrationName = getIntegrationName(toolName);
  const actionName = formatToolAction(toolName);

  // Get integration icon if available
  const integrationId = getIntegrationIdFromToolName(toolName);
  const hasCustomIcon = hasIntegrationIcon(integrationId);
  const IconComponent = getIntegrationIcon(integrationId);

  // Check if input has content to show
  const hasInputContent = input !== undefined && Object.keys(input).length > 0;

  // Check if parsed output has meaningful content to show
  const hasOutputContent = parsedOutput !== null && parsedOutput !== undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full"
    >
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {/* Header - Clickable */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center gap-2 px-3 py-2 bg-muted/30 hover:bg-muted/50 transition-colors"
        >
          {/* Status Icon */}
          <div className={cn(
            "flex items-center justify-center size-6 rounded-md shrink-0",
            isLoading && "bg-blue-500/10 text-blue-500",
            isSuccess && "bg-green-500/10 text-green-500",
            isError && "bg-red-500/10 text-red-500"
          )}>
            {isLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : isSuccess ? (
              <CheckCircle2 className="size-3.5" />
            ) : (
              <AlertCircle className="size-3.5" />
            )}
          </div>

          {/* Integration Badge with Icon */}
          <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-primary/10">
            {hasCustomIcon && IconComponent ? (
              <IconComponent size={14} />
            ) : (
              <Plug className="size-3.5 text-primary" />
            )}
            <span className="text-[10px] font-semibold text-primary uppercase tracking-wide">
              {integrationName}
            </span>
          </div>

          {/* Action Name */}
          <span className="text-xs font-medium text-foreground flex-1 text-left">
            {actionName}
          </span>

          {/* Status Text */}
          <span className={cn(
            "text-[10px]",
            isLoading && "text-blue-500",
            isSuccess && "text-green-500",
            isError && "text-red-500"
          )}>
            {isLoading ? "Running..." : isSuccess ? "Complete" : "Failed"}
          </span>

          {/* Expand Icon */}
          <div className="text-muted-foreground">
            {isExpanded ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
            )}
          </div>
        </button>

        {/* Expanded Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              {/* Input Section */}
              {hasInputContent && input && (
                <div className="px-3 py-2.5 border-t border-border/50">
                  <div className="flex items-center gap-1.5 mb-2">
                    <ArrowRight className="size-3 text-muted-foreground" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                      Input
                    </span>
                  </div>
                  <div className="text-xs font-mono bg-muted/30 rounded p-2 overflow-x-auto">
                    {renderValue(input)}
                  </div>
                </div>
              )}

              {/* Output Section */}
              {hasOutputContent && (
                <div className="px-3 py-2.5 border-t border-border/50">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Plug className="size-3 text-muted-foreground" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                      Output
                    </span>
                  </div>
                  <div className="text-xs font-mono bg-muted/30 rounded p-2 overflow-x-auto max-h-[200px] overflow-y-auto">
                    {renderValue(parsedOutput)}
                  </div>
                </div>
              )}

              {/* Error Section */}
              {isError && (
                <div className="px-3 py-2.5 border-t border-border/50 bg-red-500/5">
                  <div className="flex items-center gap-1.5 mb-2">
                    <AlertCircle className="size-3 text-red-500" />
                    <span className="text-[10px] font-medium text-red-500 uppercase tracking-wide">
                      Error
                    </span>
                  </div>
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {error || (parsedOutput ? String(parsedOutput) : "An error occurred")}
                  </p>
                </div>
              )}

              {/* Loading indicator for content */}
              {isLoading && (
                <div className="px-3 py-4 border-t border-border/50">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <motion.div
                          key={i}
                          className="size-1.5 rounded-full bg-muted-foreground/40"
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                        />
                      ))}
                    </div>
                    <span>Executing {actionName.toLowerCase()}...</span>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsed Preview */}
        {!isExpanded && hasInputContent && input && (
          <div className="px-3 py-1.5 border-t border-border/50 bg-muted/10">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground truncate">
              {Object.entries(input).slice(0, 3).map(([key, value], i) => (
                <span key={key} className="truncate">
                  {i > 0 && <span className="mx-1">•</span>}
                  <span className="font-medium">{key}:</span>{" "}
                  <span className="text-foreground/70">
                    {typeof value === "string"
                      ? value.length > 20 ? value.slice(0, 20) + "..." : value
                      : JSON.stringify(value).slice(0, 20)}
                  </span>
                </span>
              ))}
              {Object.keys(input).length > 3 && (
                <span className="text-muted-foreground">+{Object.keys(input).length - 3} more</span>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
