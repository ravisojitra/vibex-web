"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Code2,
  Database,
  FileText,
  Shield,
  Sparkles,
  ChevronDown,
  Check,
  Loader2,
  FileCode,
  FilePlus,
  FileEdit,
  FileSearch,
  Terminal,
  Search,
} from "lucide-react";
import type { ChatMessage } from "@/types/chat";

// Agent configuration
const AGENT_CONFIG: Record<string, {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  bgGradient: string;
  borderColor: string;
  iconBg: string;
  textColor: string;
}> = {
  Planner: {
    icon: FileText,
    label: "Planner",
    bgGradient: "from-violet-50/80 to-violet-50/30 dark:from-violet-950/40 dark:to-violet-950/10",
    borderColor: "border-violet-200/60 dark:border-violet-800/40",
    iconBg: "bg-violet-100 dark:bg-violet-900/50",
    textColor: "text-violet-700 dark:text-violet-300",
  },
  Coder: {
    icon: Code2,
    label: "Coder",
    bgGradient: "from-blue-50/80 to-blue-50/30 dark:from-blue-950/40 dark:to-blue-950/10",
    borderColor: "border-blue-200/60 dark:border-blue-800/40",
    iconBg: "bg-blue-100 dark:bg-blue-900/50",
    textColor: "text-blue-700 dark:text-blue-300",
  },
  Database: {
    icon: Database,
    label: "Database",
    bgGradient: "from-emerald-50/80 to-emerald-50/30 dark:from-emerald-950/40 dark:to-emerald-950/10",
    borderColor: "border-emerald-200/60 dark:border-emerald-800/40",
    iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
    textColor: "text-emerald-700 dark:text-emerald-300",
  },
  Auth: {
    icon: Shield,
    label: "Auth",
    bgGradient: "from-amber-50/80 to-amber-50/30 dark:from-amber-950/40 dark:to-amber-950/10",
    borderColor: "border-amber-200/60 dark:border-amber-800/40",
    iconBg: "bg-amber-100 dark:bg-amber-900/50",
    textColor: "text-amber-700 dark:text-amber-300",
  },
  Supervisor: {
    icon: Sparkles,
    label: "Supervisor",
    bgGradient: "from-gray-50/80 to-gray-50/30 dark:from-gray-900/40 dark:to-gray-900/10",
    borderColor: "border-gray-200/60 dark:border-gray-700/40",
    iconBg: "bg-gray-100 dark:bg-gray-800/50",
    textColor: "text-gray-700 dark:text-gray-300",
  },
};

// Extract action summary from message parts
interface ActionSummary {
  filesCreated: string[];
  filesEdited: string[];
  filesRead: string[];
  commands: number;
  searches: number;
  other: number;
}

function extractActionSummary(messages: ChatMessage[]): ActionSummary {
  const summary: ActionSummary = {
    filesCreated: [],
    filesEdited: [],
    filesRead: [],
    commands: 0,
    searches: 0,
    other: 0,
  };

  messages.forEach((message) => {
    message.parts?.forEach((part) => {
      const type = part.type;
      if (type === "tool-create_file" || type === "tool-create_multiple_files") {
        const input = (part as any).input;
        if (input?.file_path) {
          summary.filesCreated.push(input.file_path);
        }
        if (input?.file_paths) {
          summary.filesCreated.push(...input.file_paths);
        }
      } else if (type === "tool-edit_file") {
        const input = (part as any).input;
        if (input?.path) {
          summary.filesEdited.push(input.path);
        }
      } else if (type === "tool-read_file") {
        const input = (part as any).input;
        if (input?.file_path) {
          summary.filesRead.push(input.file_path);
        }
      } else if (type === "tool-bash" || type === "tool-npm_install") {
        summary.commands++;
      } else if (type === "tool-grep_search" || type === "tool-glob_search" || type === "tool-codebase_search") {
        summary.searches++;
      } else if (type.startsWith("tool-")) {
        summary.other++;
      }
    });
  });

  return summary;
}

function formatSummaryText(summary: ActionSummary, isActive: boolean): string {
  const parts: string[] = [];

  if (summary.filesCreated.length > 0) {
    parts.push(`${summary.filesCreated.length} file${summary.filesCreated.length > 1 ? 's' : ''} created`);
  }
  if (summary.filesEdited.length > 0) {
    parts.push(`${summary.filesEdited.length} file${summary.filesEdited.length > 1 ? 's' : ''} edited`);
  }
  if (summary.filesRead.length > 0) {
    parts.push(`${summary.filesRead.length} file${summary.filesRead.length > 1 ? 's' : ''} read`);
  }
  if (summary.commands > 0) {
    parts.push(`${summary.commands} command${summary.commands > 1 ? 's' : ''}`);
  }

  if (parts.length === 0) {
    return isActive ? "Working..." : "Completed";
  }

  return parts.join(" • ");
}

// File chip component
function FileChip({ path, type }: { path: string; type: "created" | "edited" | "read" }) {
  const fileName = path.split("/").pop() || path;
  const Icon = type === "created" ? FilePlus : type === "edited" ? FileEdit : FileSearch;
  const colors = {
    created: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    edited: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    read: "bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400",
  };

  return (
    <div className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium",
      colors[type]
    )}>
      <Icon className="size-3" />
      <span className="truncate max-w-[150px]" title={path}>{fileName}</span>
    </div>
  );
}

interface AgentCardProps {
  agentName: string;
  messages: ChatMessage[];
  isActive: boolean;
  isLastGroup: boolean;
  children: React.ReactNode;
}

export function AgentCard({
  agentName,
  messages,
  isActive,
  isLastGroup,
  children,
}: AgentCardProps) {
  const config = AGENT_CONFIG[agentName] || AGENT_CONFIG.Supervisor;
  const Icon = config.icon;

  // Auto-expand active agent, collapse completed ones
  const [isExpanded, setIsExpanded] = useState(isActive || isLastGroup);

  // Update expansion when active state changes
  useEffect(() => {
    if (isActive) {
      setIsExpanded(true);
    }
  }, [isActive]);

  const summary = useMemo(() => extractActionSummary(messages), [messages]);
  const summaryText = formatSummaryText(summary, isActive);

  // Show file chips in collapsed summary
  const hasFileActions = summary.filesCreated.length > 0 || summary.filesEdited.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "rounded-lg border overflow-hidden transition-all duration-200",
        `bg-gradient-to-br ${config.bgGradient}`,
        config.borderColor,
        isActive && "ring-2 ring-offset-2 ring-offset-background",
        isActive && config.borderColor.replace("border-", "ring-").replace("/60", "/80").replace("/40", "/60"),
      )}
    >
      {/* Header - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-3 py-2.5 flex items-center gap-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
      >
        {/* Agent Icon */}
        <div className={cn(
          "flex items-center justify-center size-8 rounded-lg",
          config.iconBg
        )}>
          <Icon className={cn("size-4", config.textColor)} />
        </div>

        {/* Agent Name & Summary */}
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className={cn("font-semibold text-sm", config.textColor)}>
              {config.label}
            </span>
            {isActive ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                <Loader2 className="size-2.5 animate-spin" />
                Working
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                <Check className="size-2.5" />
                Done
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {summaryText}
          </p>
        </div>

        {/* Expand/Collapse Toggle */}
        <ChevronDown
          className={cn(
            "size-4 text-muted-foreground transition-transform duration-200",
            isExpanded && "rotate-180"
          )}
        />
      </button>

      {/* Collapsed File Summary */}
      <AnimatePresence>
        {!isExpanded && hasFileActions && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-3 pb-2.5 overflow-hidden"
          >
            <div className="flex flex-wrap gap-1.5 pl-11">
              {summary.filesCreated.slice(0, 4).map((file) => (
                <FileChip key={`created-${file}`} path={file} type="created" />
              ))}
              {summary.filesEdited.slice(0, 4).map((file) => (
                <FileChip key={`edited-${file}`} path={file} type="edited" />
              ))}
              {(summary.filesCreated.length + summary.filesEdited.length > 8) && (
                <span className="text-xs text-muted-foreground px-2 py-0.5">
                  +{summary.filesCreated.length + summary.filesEdited.length - 8} more
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
            <div className="px-3 pb-3 pt-1 border-t border-inherit">
              <div className="p-2 space-y-2">
                {children}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Simple agent divider for when we don't want full cards
export function AgentDivider({ agentName, isActive }: { agentName: string; isActive?: boolean }) {
  const config = AGENT_CONFIG[agentName] || AGENT_CONFIG.Supervisor;
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2 py-2">
      <div className="h-px flex-1 bg-border/40" />
      <div className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
        `bg-gradient-to-r ${config.bgGradient}`,
        config.borderColor,
        config.textColor
      )}>
        <Icon className="size-3" />
        <span>{config.label}</span>
        {isActive && (
          <Loader2 className="size-3 animate-spin ml-0.5" />
        )}
      </div>
      <div className="h-px flex-1 bg-border/40" />
    </div>
  );
}
