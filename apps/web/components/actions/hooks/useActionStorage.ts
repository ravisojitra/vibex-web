"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import type { ActionPreferences, CustomAction } from "@/types/actions";
import { fetcher } from "@/lib/callApi";
import { authClient } from "@/lib/auth-client";

const STORAGE_KEY = "vibex_actions";

const defaultPreferences: ActionPreferences = {
  recentActions: [],
  customActions: [],
};

interface ServerSyncData {
  customActions: CustomAction[];
  recentActions: string[];
}

export function useActionStorage() {
  const [preferences, setPreferences] = useState<ActionPreferences>(defaultPreferences);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const { data: session } = authClient.useSession();
  const isAuthenticated = !!session?.user;
  const syncInProgress = useRef(false);

  // Load from localStorage
  const loadFromLocalStorage = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as ActionPreferences;
      }
    } catch (error) {
      console.error("Failed to load action preferences from localStorage:", error);
    }
    return null;
  }, []);

  // Save to localStorage
  const saveToLocalStorage = useCallback((prefs: ActionPreferences) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (error) {
      console.error("Failed to save action preferences to localStorage:", error);
    }
  }, []);

  // Sync with server
  const syncWithServer = useCallback(async (): Promise<ServerSyncData | null> => {
    if (!isAuthenticated || syncInProgress.current) return null;

    syncInProgress.current = true;
    setIsSyncing(true);

    try {
      const response = await fetcher("/actions/sync", {
        method: "GET",
      });

      return response as ServerSyncData;
    } catch (error) {
      console.error("Failed to sync actions with server:", error);
      return null;
    } finally {
      syncInProgress.current = false;
      setIsSyncing(false);
    }
  }, [isAuthenticated]);

  // Convert server data to local format
  const serverToLocalFormat = useCallback((serverData: ServerSyncData): ActionPreferences => {
    return {
      customActions: serverData.customActions,
      recentActions: serverData.recentActions.map((actionId) => ({
        actionId,
        timestamp: new Date().toISOString(),
      })),
    };
  }, []);

  // Initial load: localStorage first, then sync with server
  useEffect(() => {
    const initialize = async () => {
      // Load from localStorage first for immediate display
      const localData = loadFromLocalStorage();
      if (localData) {
        setPreferences(localData);
      }
      setIsLoaded(true);

      // If authenticated, sync with server
      if (isAuthenticated) {
        const serverData = await syncWithServer();
        if (serverData) {
          const mergedPrefs = serverToLocalFormat(serverData);
          setPreferences(mergedPrefs);
          saveToLocalStorage(mergedPrefs);
        }
      }
    };

    initialize();
  }, [isAuthenticated, loadFromLocalStorage, saveToLocalStorage, syncWithServer, serverToLocalFormat]);

  // Save to localStorage whenever preferences change (after initial load)
  useEffect(() => {
    if (isLoaded) {
      saveToLocalStorage(preferences);
    }
  }, [preferences, isLoaded, saveToLocalStorage]);

  // Add to recent (with server sync)
  const addToRecent = useCallback(async (actionId: string) => {
    // Optimistic update
    setPreferences((prev) => {
      const filtered = prev.recentActions.filter((r) => r.actionId !== actionId);
      const updated = [
        { actionId, timestamp: new Date().toISOString() },
        ...filtered,
      ].slice(0, 10);

      return {
        ...prev,
        recentActions: updated,
      };
    });

    // Sync to server if authenticated
    if (isAuthenticated) {
      try {
        await fetcher(`/actions/${actionId}/recent`, {
          method: "POST",
        });
      } catch (error) {
        console.error("Failed to sync recent action to server:", error);
      }
    }
  }, [isAuthenticated]);

  // Save custom action (with server sync) - returns the saved action
  const saveCustomAction = useCallback(
    async (action: Omit<CustomAction, "createdAt" | "updatedAt">): Promise<CustomAction> => {
      const now = new Date().toISOString();
      let fullAction: CustomAction = {
        ...action,
        createdAt: now,
        updatedAt: now,
      };

      // Check if this is an update or create
      const isUpdate = preferences.customActions.some((a) => a.id === action.id);

      // If updating, preserve original createdAt
      if (isUpdate) {
        const existing = preferences.customActions.find((a) => a.id === action.id);
        if (existing) {
          fullAction = { ...fullAction, createdAt: existing.createdAt };
        }
      }

      // Optimistic update
      setPreferences((prev) => {
        const existingIndex = prev.customActions.findIndex((a) => a.id === action.id);
        if (existingIndex >= 0) {
          const updated = [...prev.customActions];
          updated[existingIndex] = fullAction;
          return { ...prev, customActions: updated };
        }
        return { ...prev, customActions: [...prev.customActions, fullAction] };
      });

      // Sync to server if authenticated
      if (isAuthenticated) {
        try {
          if (isUpdate) {
            await fetcher(`/actions/${action.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: action.name,
                description: action.description,
                icon: action.icon,
                category: action.category,
                keywords: action.keywords,
                inputHint: action.inputHint,
                inputExamples: action.inputExamples,
                promptTemplate: action.promptTemplate,
                systemInstructions: action.systemInstructions,
              }),
            });
          } else {
            const response = await fetcher("/actions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: action.name,
                description: action.description,
                icon: action.icon,
                category: action.category,
                keywords: action.keywords,
                inputHint: action.inputHint,
                inputExamples: action.inputExamples,
                promptTemplate: action.promptTemplate,
                systemInstructions: action.systemInstructions,
              }),
            });

            // Update with server-generated ID if different
            if (response?.action?.id && response.action.id !== action.id) {
              fullAction = { ...fullAction, id: response.action.id };
              setPreferences((prev) => ({
                ...prev,
                customActions: prev.customActions.map((a) =>
                  a.id === action.id ? fullAction : a
                ),
              }));
            }
          }
        } catch (error) {
          console.error("Failed to save action to server:", error);
        }
      }

      return fullAction;
    },
    [isAuthenticated, preferences.customActions]
  );

  // Delete custom action (with server sync)
  const deleteCustomAction = useCallback(async (actionId: string) => {
    // Optimistic update
    setPreferences((prev) => ({
      ...prev,
      customActions: prev.customActions.filter((a) => a.id !== actionId),
      recentActions: prev.recentActions.filter((r) => r.actionId !== actionId),
    }));

    // Sync to server if authenticated
    if (isAuthenticated) {
      try {
        await fetcher(`/actions/${actionId}`, {
          method: "DELETE",
        });
      } catch (error) {
        console.error("Failed to delete action from server:", error);
      }
    }
  }, [isAuthenticated]);

  // Force sync with server
  const forceSync = useCallback(async () => {
    if (!isAuthenticated) return;

    const serverData = await syncWithServer();
    if (serverData) {
      const mergedPrefs = serverToLocalFormat(serverData);
      setPreferences(mergedPrefs);
      saveToLocalStorage(mergedPrefs);
    }
  }, [isAuthenticated, syncWithServer, serverToLocalFormat, saveToLocalStorage]);

  return {
    preferences,
    isLoaded,
    isSyncing,
    isAuthenticated,
    addToRecent,
    saveCustomAction,
    deleteCustomAction,
    forceSync,
    recentActions: preferences.recentActions,
    customActions: preferences.customActions,
  };
}
