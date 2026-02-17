"use client";

import { create } from "zustand";
import { fetcher } from "@/lib/callApi";
import { IFRAME_CHANNEL } from "@/types/iframe-events";

// ──────────────────────────────────────────────────────────────
// Types & Interfaces
// ──────────────────────────────────────────────────────────────

export type DeviceSize = "desktop" | "tablet" | "mobile";

interface PreviewData {
  previewUrl: string;
  sandboxId: string;
}

interface SelectedElement {
  id: string;
  selector: string;
  tag?: string;
  html?: string;
  position?: { x: number; y: number };
}

interface PreviewState {
  // Core Preview State
  previewUrl: string | null;
  sandboxId: string | null;
  isLoading: boolean;
  error: string | null;
  deviceSize: DeviceSize;
  projectId: string | null;

  // Navigation State
  iframeRef: HTMLIFrameElement | null;
  canGoBack: boolean;
  canGoForward: boolean;
  currentUrl: string;
  navigationHistory: string[];
  currentHistoryIndex: number;

  // Visual Inspector State
  isVisualInspectorEnabled: boolean;
  hoveredElement: SelectedElement | null;
  selectedElements: SelectedElement[];

  // AI Fix State
  currentNavigationUrl: string | null;
  aiFixRequest: { errorMessage: string; errorStack?: string; navigationUrl?: string } | null;

  // Internal State (not exposed to components)
  iframeKey: number;
  pollingActive: boolean;
  pollAttempts: number;
  pollIntervalId: NodeJS.Timeout | null;

  // Health Check State (background polling for recovery)
  healthCheckActive: boolean;
  healthCheckIntervalId: NodeJS.Timeout | null;

  // Restart State (track 502 restart attempts)
  restartAttempted: boolean;

  // Core Actions
  initializePreview: (projectId: string) => Promise<void>;
  refreshIframe: () => void;
  hardRefresh: (projectId: string) => Promise<void>;
  clearError: () => void;

  // Navigation Actions
  setIframeRef: (ref: HTMLIFrameElement | null) => void;
  navigateBack: () => void;
  navigateForward: () => void;
  navigateToUrl: (url: string) => void;
  updateNavigationFromIframe: (url: string) => void;
  openInNewTab: () => void;

  // Device Actions
  setDeviceSize: (size: DeviceSize) => void;

  // Visual Inspector Actions
  toggleVisualInspector: () => void;
  disableVisualInspector: () => void;
  setHoveredElement: (element: SelectedElement | null) => void;
  setSelectedElements: (elements: SelectedElement[]) => void;
  addSelectedElement: (element: SelectedElement) => void;
  removeSelectedElement: (elementId: string) => void;
  clearSelectedElements: () => void;

  // AI Fix Actions
  setCurrentNavigationUrl: (url: string | null) => void;
  requestAIFix: (message: string, stack?: string, navigationUrl?: string) => void;
  clearAIFix: () => void;

  // Iframe Event Handlers
  handleIframeLoad: () => void;
  handleIframeError: () => void;

  // Private Actions
  startPolling: (previewUrl: string) => void;
  stopPolling: () => void;

  // Health Check Actions (background recovery)
  startHealthCheck: (previewUrl: string) => void;
  stopHealthCheck: () => void;
}

// ──────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────

const POLLING_CONFIG = {
  INTERVAL: 2000, // 2 seconds
  MAX_ATTEMPTS: 30, // 60 seconds total
};

const HEALTH_CHECK_CONFIG = {
  INTERVAL: 3000, // 3 seconds (background, less aggressive)
  MAX_ATTEMPTS: 60, // 3 minutes total (longer for recovery scenarios)
  REFRESH_TIMEOUT: 10000, // 10 seconds before starting health check after refresh
};

// ──────────────────────────────────────────────────────────────
// Helper Functions
// ──────────────────────────────────────────────────────────────

interface UrlCheckResult {
  isReady: boolean;
  status: number | null;
  is502: boolean;
}

const checkUrlAvailability = async (url: string): Promise<UrlCheckResult> => {
  try {
    const response = await fetch(url);
    console.log("[preview] checking url availability", response.status, response.ok);
    return {
      isReady: response.status === 200,
      status: response.status,
      is502: response.status === 502
    };
  } catch {
    return {
      isReady: false,
      status: null,
      is502: false
    };
  }
};

const restartApplication = async (projectId: string): Promise<boolean> => {
  try {
    console.log("[preview] Attempting to restart application for project:", projectId);
    const response = await fetcher(`/projects/${projectId}/preview/restart-app`, {
      method: 'POST',
    });
    console.log("[preview] Restart app response:", response);
    return response.success === true;
  } catch (error) {
    console.error("[preview] Failed to restart application:", error);
    return false;
  }
};

interface IframeCommand {
  channel: string;
  action: string;
  [key: string]: unknown;
}

const sendIframeCommand = (iframe: HTMLIFrameElement | null, command: IframeCommand) => {
  if (iframe?.contentWindow) {
    iframe.contentWindow.postMessage(command, "*");
  }
};

// ──────────────────────────────────────────────────────────────
// Zustand Store
// ──────────────────────────────────────────────────────────────

export const usePreviewStore = create<PreviewState>((set, get) => ({
  // Initial State
  previewUrl: null,
  sandboxId: null,
  isLoading: false,
  error: null,
  deviceSize: "desktop",
  projectId: null,

  // Navigation State
  iframeRef: null,
  canGoBack: false,
  canGoForward: false,
  currentUrl: "/",
  navigationHistory: ["/"],
  currentHistoryIndex: 0,

  // Visual Inspector State
  isVisualInspectorEnabled: false,
  hoveredElement: null,
  selectedElements: [],

  // AI Fix State
  currentNavigationUrl: null,
  aiFixRequest: null,

  // Internal State
  iframeKey: 0,
  pollingActive: false,
  pollAttempts: 0,
  pollIntervalId: null,

  // Health Check State
  healthCheckActive: false,
  healthCheckIntervalId: null,

  // Restart State
  restartAttempted: false,

  // ──────────────────────────────────────────────────────────────
  // Core Actions
  // ──────────────────────────────────────────────────────────────

  initializePreview: async (projectId: string) => {
    const state = get();

    // If already initialized with same project, just refresh
    if (state.projectId === projectId && state.previewUrl) {
      get().refreshIframe();
      return;
    }

    // Stop any existing polling/health checks from previous project
    get().stopPolling();
    get().stopHealthCheck();

    // Clear all preview state when switching projects
    set({
      isLoading: true,
      error: null,
      projectId,
      // Clear previous project's preview data
      previewUrl: null,
      sandboxId: null,
      // Reset polling state
      pollAttempts: 0,
      pollingActive: false,
      // Reset navigation state
      navigationHistory: ["/"],
      currentHistoryIndex: 0,
      currentUrl: "/",
      canGoBack: false,
      canGoForward: false,
      // Reset iframe
      iframeKey: state.iframeKey + 1,
      // Reset visual inspector
      isVisualInspectorEnabled: false,
      hoveredElement: null,
      selectedElements: [],
      // Reset AI fix state
      currentNavigationUrl: null,
      aiFixRequest: null,
      // Reset restart state
      restartAttempted: false,
    });

    try {
      const response = await fetcher(`/projects/${projectId}/preview`);

      if (response.success && response.data) {
        const data = response.data as PreviewData;
        // Set pollingActive: true BEFORE previewUrl to avoid race condition
        // where iframe fires events before polling state is set
        set({
          previewUrl: data.previewUrl,
          sandboxId: data.sandboxId,
          pollingActive: true,
        });

        // Start polling to check if URL is ready
        get().startPolling(data.previewUrl);
      } else {
        throw new Error(response.error || "Failed to get preview URL");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to initialize preview";
      set({ error: errorMessage, isLoading: false });
      console.error("Preview initialization error:", err);
    }
  },

  refreshIframe: () => {
    const state = get();
    if (!state.previewUrl) return;

    // Stop any existing health check before refreshing
    get().stopHealthCheck();

    set({
      isLoading: true,
      error: null,
      iframeKey: state.iframeKey + 1
    });

    // The iframe will reload due to key change
    // Loading will be set to false in handleIframeLoad

    // Set a timeout - if iframe doesn't load within X seconds, start health check
    // This handles cases where the sandbox isn't ready yet after code generation
    setTimeout(() => {
      const currentState = get();
      if (currentState.isLoading && !currentState.healthCheckActive && currentState.previewUrl) {
        console.log("[preview] Refresh timeout - starting background health check");
        get().startHealthCheck(currentState.previewUrl);
      }
    }, HEALTH_CHECK_CONFIG.REFRESH_TIMEOUT);
  },

  hardRefresh: async (projectId: string) => {
    get().stopPolling();

    set({
      isLoading: true,
      error: null,
      projectId,
      navigationHistory: ["/"],
      currentHistoryIndex: 0,
      currentUrl: "/",
      canGoBack: false,
      canGoForward: false
    });

    try {
      const response = await fetcher(`/projects/${projectId}/preview/restart`, {
        method: 'POST'
      });

      if (response.success && response.data) {
        const data = response.data as PreviewData;
        set({
          previewUrl: data.previewUrl,
          sandboxId: data.sandboxId,
          iframeKey: get().iframeKey + 1
        });

        // Start polling for new URL
        get().startPolling(data.previewUrl);
      } else {
        throw new Error(response.error || "Failed to restart preview");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to restart preview";
      set({ error: errorMessage, isLoading: false });
      console.error("Preview hard refresh error:", err);
    }
  },

  clearError: () => set({ error: null }),

  // ──────────────────────────────────────────────────────────────
  // Navigation Actions
  // ──────────────────────────────────────────────────────────────

  setIframeRef: (ref) => set({ iframeRef: ref }),

  navigateBack: () => {
    const state = get();
    if (!state.canGoBack || !state.iframeRef || !state.previewUrl) return;

    const newIndex = state.currentHistoryIndex - 1;
    const newUrl = state.navigationHistory[newIndex];
    if (!newUrl) return;

    try {
      const baseUrl = new URL(state.previewUrl);
      baseUrl.pathname = newUrl;
      state.iframeRef.src = baseUrl.toString();

      set({
        currentHistoryIndex: newIndex,
        currentUrl: newUrl,
        canGoBack: newIndex > 0,
        canGoForward: true
      });
    } catch (e) {
      console.error('Navigation error:', e);
    }
  },

  navigateForward: () => {
    const state = get();
    if (!state.canGoForward || !state.iframeRef || !state.previewUrl) return;

    const newIndex = state.currentHistoryIndex + 1;
    const newUrl = state.navigationHistory[newIndex];
    if (!newUrl) return;

    try {
      const baseUrl = new URL(state.previewUrl);
      baseUrl.pathname = newUrl;
      state.iframeRef.src = baseUrl.toString();

      set({
        currentHistoryIndex: newIndex,
        currentUrl: newUrl,
        canGoBack: true,
        canGoForward: newIndex < state.navigationHistory.length - 1
      });
    } catch (e) {
      console.error('Navigation error:', e);
    }
  },

  navigateToUrl: (url: string) => {
    const state = get();
    if (!state.iframeRef || !state.previewUrl) return;

    const path = url.startsWith('/') ? url : `/${url}`;

    try {
      const baseUrl = new URL(state.previewUrl);
      baseUrl.pathname = path;
      state.iframeRef.src = baseUrl.toString();

      // Update navigation history
      const newHistory = state.navigationHistory.slice(0, state.currentHistoryIndex + 1);
      newHistory.push(path);

      set({
        navigationHistory: newHistory,
        currentHistoryIndex: newHistory.length - 1,
        currentUrl: path,
        canGoBack: newHistory.length > 1,
        canGoForward: false
      });
    } catch (e) {
      console.error('Navigation error:', e);
    }
  },

  updateNavigationFromIframe: (url: string) => {
    const state = get();
    if (url === state.currentUrl) return;

    const newHistory = state.navigationHistory.slice(0, state.currentHistoryIndex + 1);
    newHistory.push(url);

    set({
      navigationHistory: newHistory,
      currentHistoryIndex: newHistory.length - 1,
      currentUrl: url,
      canGoBack: newHistory.length > 1,
      canGoForward: false
    });
  },

  openInNewTab: () => {
    const state = get();
    if (!state.previewUrl) return;

    try {
      const url = new URL(state.previewUrl);
      url.pathname = state.currentUrl;
      window.open(url.toString(), "_blank");
    } catch (e) {
      console.error('Failed to open in new tab:', e);
    }
  },

  // ──────────────────────────────────────────────────────────────
  // Device Actions
  // ──────────────────────────────────────────────────────────────

  setDeviceSize: (size) => set({ deviceSize: size }),

  // ──────────────────────────────────────────────────────────────
  // Visual Inspector Actions
  // ──────────────────────────────────────────────────────────────

  toggleVisualInspector: () => {
    const state = get();
    const newEnabled = !state.isVisualInspectorEnabled;

    set({ isVisualInspectorEnabled: newEnabled });

    // Send command to iframe
    sendIframeCommand(state.iframeRef, {
      channel: IFRAME_CHANNEL.INSPECTOR,
      action: "ACTIVATE",
      value: newEnabled
    });

    // Clear selections when disabling
    if (!newEnabled) {
      set({
        hoveredElement: null,
        selectedElements: []
      });
    }
  },

  disableVisualInspector: () => {
    const state = get();
    if (!state.isVisualInspectorEnabled) return;

    set({
      isVisualInspectorEnabled: false,
      hoveredElement: null,
      selectedElements: []
    });

    // Send command to iframe to deactivate
    sendIframeCommand(state.iframeRef, {
      channel: IFRAME_CHANNEL.INSPECTOR,
      action: "ACTIVATE",
      value: false
    });
  },

  setHoveredElement: (element) => set({ hoveredElement: element }),

  setSelectedElements: (elements) => set({ selectedElements: elements }),

  addSelectedElement: (element) => {
    const state = get();
    const exists = state.selectedElements.some(el => el.id === element.id);
    if (!exists) {
      set({ selectedElements: [...state.selectedElements, element] });
    }
  },

  removeSelectedElement: (elementId) => {
    const state = get();
    set({
      selectedElements: state.selectedElements.filter(el => el.id !== elementId)
    });

    // Send deselect command to iframe
    sendIframeCommand(state.iframeRef, {
      channel: IFRAME_CHANNEL.INSPECTOR,
      action: "REMOVE_SELECTED",
      elementId
    });
  },

  clearSelectedElements: () => {
    set({ selectedElements: [] });

    // Send clear command to iframe
    sendIframeCommand(get().iframeRef, {
      channel: IFRAME_CHANNEL.INSPECTOR,
      action: "CLEAR_SELECTIONS"
    });
  },

  // ──────────────────────────────────────────────────────────────
  // AI Fix Actions
  // ──────────────────────────────────────────────────────────────

  setCurrentNavigationUrl: (url) => set({ currentNavigationUrl: url }),

  requestAIFix: (message, stack, navigationUrl) => {
    const state = get();
    set({
      aiFixRequest: {
        errorMessage: message,
        errorStack: stack,
        navigationUrl: navigationUrl || state.currentNavigationUrl || undefined
      }
    });
  },

  clearAIFix: () => set({ aiFixRequest: null }),

  // ──────────────────────────────────────────────────────────────
  // Iframe Event Handlers
  // ──────────────────────────────────────────────────────────────

  handleIframeLoad: () => {
    const state = get();
    console.log("[preview] Iframe loaded successfully");

    // Only hide loader if we're not actively polling
    // (polling means URL wasn't confirmed available yet)
    if (!state.pollingActive) {
      get().stopHealthCheck();
      set({ isLoading: false, error: null });
    }
  },

  handleIframeError: () => {
    const state = get();
    console.error("[preview] Iframe failed to load");

    // Keep showing loader while polling is active (waiting for URL to be ready)
    if (state.pollingActive) {
      console.log("[preview] Still polling, keeping loader visible");
      return;
    }

    // Only hide loader if not polling - URL was ready but iframe failed
    set({ isLoading: false });

    // Start background health check to auto-reload when ready
    if (state.previewUrl && !state.healthCheckActive) {
      get().startHealthCheck(state.previewUrl);
    }
  },

  // ──────────────────────────────────────────────────────────────
  // Private Actions
  // ──────────────────────────────────────────────────────────────

  startPolling: (previewUrl: string) => {
    // pollingActive may already be true (set in initializePreview to avoid race condition)
    // Just ensure pollAttempts is reset
    set({ pollingActive: true, pollAttempts: 0 });

    const poll = async () => {
      const currentState = get();

      if (!currentState.pollingActive) return;

      if (currentState.pollAttempts >= POLLING_CONFIG.MAX_ATTEMPTS) {
        console.warn("[preview] Max poll attempts reached");
        set({
          error: "Preview is taking too long to start. Please try refreshing.",
          isLoading: false,
          pollingActive: false
        });
        return;
      }

      const result = await checkUrlAvailability(previewUrl);

      if (result.isReady) {
        console.log("[preview] URL is ready, loading iframe");
        get().stopPolling();
        // Reset restart flag on success
        set({
          iframeKey: currentState.iframeKey + 1,
          restartAttempted: false
        });
      } else {
        // Handle 502 - application not running, trigger restart
        if (result.is502 && !currentState.restartAttempted && currentState.projectId) {
          console.log("[preview] Got 502, attempting to restart application");
          set({ restartAttempted: true });
          await restartApplication(currentState.projectId);
        }

        set({ pollAttempts: currentState.pollAttempts + 1 });

        // Schedule next poll
        const timeoutId = setTimeout(poll, POLLING_CONFIG.INTERVAL);
        set({ pollIntervalId: timeoutId });
      }
    };

    // Start first poll
    poll();
  },

  stopPolling: () => {
    const state = get();

    if (state.pollIntervalId) {
      clearTimeout(state.pollIntervalId);
    }

    set({
      pollingActive: false,
      pollAttempts: 0,
      pollIntervalId: null
    });
  },

  // ──────────────────────────────────────────────────────────────
  // Health Check Actions (Background Recovery)
  // ──────────────────────────────────────────────────────────────

  startHealthCheck: (previewUrl: string) => {
    const state = get();
    if (state.healthCheckActive) return;

    console.log("[preview] Starting background health check");
    set({ healthCheckActive: true });

    let attempts = 0;

    const check = async () => {
      const currentState = get();

      if (!currentState.healthCheckActive) return;

      if (attempts >= HEALTH_CHECK_CONFIG.MAX_ATTEMPTS) {
        console.warn("[preview] Health check max attempts reached");
        get().stopHealthCheck();
        return;
      }

      const result = await checkUrlAvailability(previewUrl);

      if (result.isReady) {
        console.log("[preview] Health check: URL is ready, refreshing iframe");
        get().stopHealthCheck();
        // Refresh the iframe now that it's available
        set({
          isLoading: true,
          error: null,
          iframeKey: currentState.iframeKey + 1,
          restartAttempted: false
        });
      } else {
        // Handle 502 - application not running, trigger restart
        if (result.is502 && !currentState.restartAttempted && currentState.projectId) {
          console.log("[preview] Health check got 502, attempting to restart application");
          set({ restartAttempted: true });
          await restartApplication(currentState.projectId);
        }

        attempts++;
        // Schedule next check
        const timeoutId = setTimeout(check, HEALTH_CHECK_CONFIG.INTERVAL);
        set({ healthCheckIntervalId: timeoutId });
      }
    };

    // Start first check
    check();
  },

  stopHealthCheck: () => {
    const state = get();

    if (state.healthCheckIntervalId) {
      clearTimeout(state.healthCheckIntervalId);
    }

    set({
      healthCheckActive: false,
      healthCheckIntervalId: null
    });
  }
}));

// ──────────────────────────────────────────────────────────────
// Selector Hooks for Optimized Subscriptions
// ──────────────────────────────────────────────────────────────

export const usePreviewUrl = () => usePreviewStore((state) => state.previewUrl);
export const usePreviewLoading = () => usePreviewStore((state) => state.isLoading);
export const usePreviewError = () => usePreviewStore((state) => state.error);
export const usePreviewDevice = () => {
  const deviceSize = usePreviewStore((state) => state.deviceSize);
  const setDeviceSize = usePreviewStore((state) => state.setDeviceSize);

  return {
    deviceSize,
    setDeviceSize,
  };
};

export const usePreviewNavigation = () => ({
  canGoBack: usePreviewStore((state) => state.canGoBack),
  canGoForward: usePreviewStore((state) => state.canGoForward),
  currentUrl: usePreviewStore((state) => state.currentUrl),
  navigateBack: usePreviewStore((state) => state.navigateBack),
  navigateForward: usePreviewStore((state) => state.navigateForward),
  navigateToUrl: usePreviewStore((state) => state.navigateToUrl),
  openInNewTab: usePreviewStore((state) => state.openInNewTab),
  updateNavigationFromIframe: usePreviewStore((state) => state.updateNavigationFromIframe)
});


export const useVisualInspector = () => {
  return {
    isEnabled: usePreviewStore((state) => state.isVisualInspectorEnabled),
    toggle: usePreviewStore((state) => state.toggleVisualInspector),
    disable: usePreviewStore((state) => state.disableVisualInspector),
    hoveredElement: usePreviewStore((state) => state.hoveredElement),
    selectedElements: usePreviewStore((state) => state.selectedElements),
    removeSelectedElement: usePreviewStore((state) => state.removeSelectedElement),
    clearSelectedElements: usePreviewStore((state) => state.clearSelectedElements),
    setHoveredElement: usePreviewStore((state) => state.setHoveredElement),
    setSelectedElements: usePreviewStore((state) => state.setSelectedElements),
    addSelectedElement: usePreviewStore((state) => state.addSelectedElement),
  }
}

export const useAIFix = () => {
  const currentNavigationUrl = usePreviewStore((state) => state.currentNavigationUrl);
  const aiFixRequest = usePreviewStore((state) => state.aiFixRequest);
  const setCurrentNavigationUrl = usePreviewStore((state) => state.setCurrentNavigationUrl);
  const requestAIFix = usePreviewStore((state) => state.requestAIFix);
  const clearAIFix = usePreviewStore((state) => state.clearAIFix);
  return {
    currentNavigationUrl,
    aiFixRequest,
    setCurrentNavigationUrl,
    requestAIFix,
    clearAIFix
  };
};

export const usePreviewActions = () => {
  const refreshIframe = usePreviewStore((state) => state.refreshIframe);
  const hardRefresh = usePreviewStore((state) => state.hardRefresh);
  const clearError = usePreviewStore((state) => state.clearError);
  const initializePreview = usePreviewStore((state) => state.initializePreview);
  return {
    refreshIframe,
    hardRefresh,
    clearError,
    initializePreview
  };
};

export const useIframeHandlers = () => {
  const setIframeRef = usePreviewStore((state) => state.setIframeRef);
  const handleIframeLoad = usePreviewStore((state) => state.handleIframeLoad);
  const handleIframeError = usePreviewStore((state) => state.handleIframeError);
  const iframeKey = usePreviewStore((state) => state.iframeKey);
  return {
    setIframeRef,
    handleIframeLoad,
    handleIframeError,
    iframeKey
  };
};

// ──────────────────────────────────────────────────────────────
// Helper to get loading message based on context
// ──────────────────────────────────────────────────────────────

export const getPreviewLoadingMessage = () => {
  return "Loading your app...";
};