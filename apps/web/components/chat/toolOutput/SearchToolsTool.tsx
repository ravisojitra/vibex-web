"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Wrench, CheckCircle2, AlertCircle, Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { getIntegrationIcon, hasIntegrationIcon } from "@/lib/integration-icons";

interface SearchResult {
  name: string;
  description: string;
  integration: string;
}

interface SearchToolsToolProps {
  query: string;
  integration?: string;
  limit?: number;
  output?: {
    available_tools?: SearchResult[];
    message?: string;
    hint?: string;
    connected_integrations?: string[];
  };
}

export function SearchToolsTool({ query, integration, output }: SearchToolsToolProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const isLoading = !output;
  const hasResults = output?.available_tools && output.available_tools.length > 0;
  const noResults = output && (!output.available_tools || output.available_tools.length === 0);
  const resultCount = output?.available_tools?.length ?? 0;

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
            hasResults && "bg-green-500/10 text-green-500",
            noResults && "bg-amber-500/10 text-amber-500"
          )}>
            {isLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : hasResults ? (
              <CheckCircle2 className="size-3.5" />
            ) : (
              <AlertCircle className="size-3.5" />
            )}
          </div>

          {/* Tool Badge */}
          <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-primary/10">
            <Search className="size-3.5 text-primary" />
            <span className="text-[10px] font-semibold text-primary uppercase tracking-wide">
              Search Tools
            </span>
          </div>

          {/* Query Preview */}
          <span className="text-xs text-muted-foreground flex-1 text-left truncate">
            "{query}"
          </span>

          {/* Status Text */}
          <span className={cn(
            "text-[10px]",
            isLoading && "text-blue-500",
            hasResults && "text-green-500",
            noResults && "text-amber-500"
          )}>
            {isLoading ? "Searching..." : hasResults ? `${resultCount} found` : "No results"}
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
              {/* Query Details */}
              <div className="px-3 py-2.5 border-t border-border/50">
                <div className="flex items-center gap-2">
                  <Search className="size-3.5 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground">Query:</span>
                  <code className="text-xs font-mono text-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                    {query}
                  </code>
                  {integration && (
                    <>
                      <span className="text-xs text-muted-foreground">in</span>
                      <code className="text-xs font-mono text-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                        {integration}
                      </code>
                    </>
                  )}
                </div>
              </div>

              {/* Loading State */}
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
                    <span>Searching available integration tools...</span>
                  </div>
                </div>
              )}

              {/* Results */}
              {hasResults && output?.available_tools && (
                <div className="border-t border-border/50 divide-y divide-border/30 max-h-[250px] overflow-y-auto">
                  {output.available_tools.map((tool, index) => {
                    const integrationId = tool.integration.toLowerCase();
                    const hasIcon = hasIntegrationIcon(integrationId);
                    const IconComponent = getIntegrationIcon(integrationId);

                    return (
                      <motion.div
                        key={tool.name}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="px-3 py-2.5 hover:bg-muted/20 transition-colors"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex items-center justify-center size-5 rounded bg-primary/10 text-primary shrink-0 mt-0.5">
                            {hasIcon && IconComponent ? (
                              <IconComponent size={12} />
                            ) : (
                              <Wrench className="size-3" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <code className="text-xs font-mono font-medium text-foreground">
                                {tool.name}
                              </code>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground uppercase tracking-wide">
                                {tool.integration}
                              </span>
                            </div>
                            {tool.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                {tool.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* No Results */}
              {noResults && (
                <div className="px-3 py-4 border-t border-border/50">
                  <p className="text-xs text-muted-foreground">
                    {output?.message || "No matching tools found."}
                  </p>
                  {output?.connected_integrations && output.connected_integrations.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Connected: {output.connected_integrations.join(", ")}
                    </p>
                  )}
                </div>
              )}

              {/* Hint */}
              {output?.hint && hasResults && (
                <div className="px-3 py-2 bg-muted/20 border-t border-border/50">
                  <p className="text-[11px] text-muted-foreground italic">
                    {output.hint}
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsed Preview */}
        {!isExpanded && hasResults && output?.available_tools && (
          <div className="px-3 py-1.5 border-t border-border/50 bg-muted/10">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground truncate">
              {output.available_tools.slice(0, 3).map((tool, i) => (
                <span key={tool.name} className="truncate">
                  {i > 0 && <span className="mx-1">•</span>}
                  <code className="font-mono text-foreground/70">{tool.name}</code>
                </span>
              ))}
              {output.available_tools.length > 3 && (
                <span className="text-muted-foreground">+{output.available_tools.length - 3} more</span>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
