"use client";

import { useMemo } from "react";
import { SYSTEM_ACTIONS } from "@vibex/constants";
import { ACTION_CATEGORIES, type Action, type ActionCategory } from "@/types/actions";
import { useActionStorage } from "./useActionStorage";

export interface ActionGroup {
  category: ActionCategory;
  label: string;
  icon: string;
  actions: Action[];
}

export function useActions() {
  const {
    isLoaded,
    addToRecent,
    saveCustomAction,
    deleteCustomAction,
    recentActions,
    customActions,
  } = useActionStorage();

  // Combine system actions with custom actions
  const allActions = useMemo(() => {
    return [...SYSTEM_ACTIONS, ...customActions];
  }, [customActions]);

  // Get recent actions (actual Action objects)
  const recentActionsList = useMemo(() => {
    return recentActions
      .map((r) => allActions.find((a) => a.id === r.actionId))
      .filter((a): a is Action => a !== undefined)
      .slice(0, 5);
  }, [recentActions, allActions]);

  // Group actions by category
  const groupedActions = useMemo((): ActionGroup[] => {
    const groups: ActionGroup[] = [];

    // Add recent actions first if any
    if (recentActionsList.length > 0) {
      const recentCategory = ACTION_CATEGORIES.find((c) => c.id === "recent");
      if (recentCategory) {
        groups.push({
          category: "recent",
          label: recentCategory.label,
          icon: recentCategory.icon,
          actions: recentActionsList,
        });
      }
    }

    // Add other categories
    for (const category of ACTION_CATEGORIES) {
      if (category.id === "recent") continue; // Already handled

      const categoryActions = allActions.filter((a) => a.category === category.id);
      if (categoryActions.length > 0) {
        groups.push({
          category: category.id,
          label: category.label,
          icon: category.icon,
          actions: categoryActions,
        });
      }
    }

    return groups;
  }, [allActions, recentActionsList]);

  // Get action by ID
  const getActionById = (id: string): Action | undefined => {
    return allActions.find((a) => a.id === id);
  };

  return {
    allActions,
    groupedActions,
    recentActions: recentActionsList,
    customActions,
    isLoaded,
    addToRecent,
    saveCustomAction,
    deleteCustomAction,
    getActionById,
  };
}
