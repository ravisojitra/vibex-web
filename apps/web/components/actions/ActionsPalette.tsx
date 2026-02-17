"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { Search, Plus } from "lucide-react";
import type { Action } from "@/types/actions";
import { useActions, type ActionGroup } from "./hooks/useActions";
import { useActionSearch } from "./hooks/useActionSearch";
import { ActionsList } from "./ActionsList";
import { cn } from "@/lib/utils";

interface ActionsPaletteProps {
  open: boolean;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onSelectAction: (action: Action) => void;
  onClose: () => void;
  onCreateCustomAction?: () => void;
}

export function ActionsPalette({
  open,
  searchTerm,
  onSearchChange,
  onSelectAction,
  onClose,
  onCreateCustomAction,
}: ActionsPaletteProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    allActions,
    groupedActions,
    addToRecent,
  } = useActions();

  const { filteredActions, highlightMatch } = useActionSearch({
    actions: allActions,
    searchTerm,
  });

  // When searching, show flat list; otherwise show grouped
  const displayGroups = useMemo((): ActionGroup[] => {
    if (searchTerm.trim()) {
      // Show flat search results
      if (filteredActions.length === 0) return [];
      return [
        {
          category: "recent",
          label: "Search Results",
          icon: "search",
          actions: filteredActions,
        },
      ];
    }
    return groupedActions;
  }, [searchTerm, filteredActions, groupedActions]);

  // Total number of actions for navigation
  const totalActions = useMemo(() => {
    return displayGroups.reduce((sum, group) => sum + group.actions.length, 0);
  }, [displayGroups]);

  // Reset active index when search changes
  useEffect(() => {
    setActiveIndex(0);
  }, [searchTerm]);

  // Get action at current index
  const getActionAtIndex = useCallback(
    (index: number): Action | null => {
      let currentIndex = 0;
      for (const group of displayGroups) {
        for (const action of group.actions) {
          if (currentIndex === index) return action;
          currentIndex++;
        }
      }
      return null;
    },
    [displayGroups]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!open) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setActiveIndex((prev) => Math.min(prev + 1, totalActions - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setActiveIndex((prev) => Math.max(prev - 1, 0));
          break;
        case "Enter":
        case "Tab":
          e.preventDefault();
          const action = getActionAtIndex(activeIndex);
          if (action) {
            handleSelectAction(action);
          }
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
      }
    },
    [open, activeIndex, totalActions, getActionAtIndex, onClose]
  );

  // Handle action selection
  const handleSelectAction = useCallback(
    (action: Action) => {
      addToRecent(action.id);
      onSelectAction(action);
    },
    [addToRecent, onSelectAction]
  );

  // Scroll active item into view
  useEffect(() => {
    if (!open || !containerRef.current) return;

    const activeElement = containerRef.current.querySelector(
      '[aria-selected="true"]'
    );
    if (activeElement) {
      activeElement.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  return (
    <div
      ref={containerRef}
      className={cn(
        "absolute bottom-full left-0 right-0 mb-2 z-50",
        "bg-card border border-border rounded-lg shadow-lg",
        "max-h-[400px] flex flex-col overflow-hidden"
      )}
      onKeyDown={handleKeyDown}
    >
      {/* Search header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-background/50">
        <Search size={16} className="text-muted-foreground" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search actions..."
          className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground"
          autoFocus
        />
        <kbd className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded border border-border">
          ESC
        </kbd>
      </div>

      {/* Actions list */}
      <ActionsList
        groups={displayGroups}
        activeIndex={activeIndex}
        searchTerm={searchTerm}
        highlightMatch={highlightMatch}
        onSelectAction={handleSelectAction}
      />

      {/* Footer with create action button */}
      <div className="flex items-center justify-between px-3 py-2 border-t border-border text-xs text-muted-foreground bg-background/50">
        <div className="flex items-center gap-3">
          <span>
            <kbd className="bg-secondary px-1 rounded border border-border">↑↓</kbd> Navigate
          </span>
          <span>
            <kbd className="bg-secondary px-1 rounded border border-border">Enter</kbd> Select
          </span>
        </div>
        {onCreateCustomAction && (
          <button
            onClick={onCreateCustomAction}
            className="flex items-center gap-1 text-brand hover:underline"
          >
            <Plus size={12} />
            Create Action
          </button>
        )}
      </div>
    </div>
  );
}
