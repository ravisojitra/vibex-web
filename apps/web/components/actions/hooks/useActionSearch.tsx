"use client";

import React, { useMemo } from "react";
import type { Action, ActionCategory } from "@/types/actions";

interface UseActionSearchProps {
  actions: Action[];
  searchTerm: string;
  category?: ActionCategory;
}

interface UseActionSearchResult {
  filteredActions: Action[];
  highlightMatch: (text: string, term: string) => React.ReactNode;
}

// Simple fuzzy match scoring
function fuzzyScore(text: string, query: string): number {
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();

  // Exact match gets highest score
  if (lowerText === lowerQuery) return 100;

  // Starts with query
  if (lowerText.startsWith(lowerQuery)) return 80;

  // Contains query
  if (lowerText.includes(lowerQuery)) return 60;

  // Check if all characters exist in order (fuzzy)
  let queryIndex = 0;
  let consecutiveMatches = 0;
  let maxConsecutive = 0;

  for (let i = 0; i < lowerText.length && queryIndex < lowerQuery.length; i++) {
    if (lowerText[i] === lowerQuery[queryIndex]) {
      queryIndex++;
      consecutiveMatches++;
      maxConsecutive = Math.max(maxConsecutive, consecutiveMatches);
    } else {
      consecutiveMatches = 0;
    }
  }

  if (queryIndex === lowerQuery.length) {
    return 20 + maxConsecutive * 5;
  }

  return 0;
}

// Score an action based on search query
function scoreAction(action: Action, query: string): number {
  if (!query) return 0;

  const scores = [
    fuzzyScore(action.name, query) * 2, // Name is most important
    fuzzyScore(action.description, query),
    ...action.keywords.map((k) => fuzzyScore(k, query) * 1.5),
  ];

  return Math.max(...scores);
}

export function useActionSearch({
  actions,
  searchTerm,
  category,
}: UseActionSearchProps): UseActionSearchResult {
  const filteredActions = useMemo(() => {
    let result = actions;

    // Filter by category first
    if (category) {
      result = result.filter((a) => a.category === category);
    }

    // If no search term, return category-filtered results
    if (!searchTerm.trim()) {
      return result;
    }

    // Score and sort by relevance
    const scored = result
      .map((action) => ({
        action,
        score: scoreAction(action, searchTerm),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.map((item) => item.action);
  }, [actions, searchTerm, category]);

  // Highlight matching text
  const highlightMatch = (text: string, term: string): React.ReactNode => {
    if (!term.trim()) return text;

    const lowerText = text.toLowerCase();
    const lowerTerm = term.toLowerCase();
    const index = lowerText.indexOf(lowerTerm);

    if (index === -1) return text;

    const before = text.slice(0, index);
    const match = text.slice(index, index + term.length);
    const after = text.slice(index + term.length);

    return (
      <>
        {before}
        <span className="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5">{match}</span>
        {after}
      </>
    );
  };

  return {
    filteredActions,
    highlightMatch,
  };
}
