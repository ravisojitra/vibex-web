"use client";

import { useEffect, useCallback, useRef } from "react";
import {
  IframeEvent,
  isIframeEvent,
  isFlexAppException,
  isFlexAppBoundaryError,
  isFlexAppFixWithAI,
  isFlexAppNavigation,
  IFRAME_EVENT_TYPES,
  FlexAppExceptionEvent,
  FlexAppBoundaryErrorEvent,
  FlexAppFixWithAIEvent,
  FlexAppNavigationEvent,
} from "@/types/iframe-events";

interface IframeMessageHandlers {
  [IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION]?: (event: FlexAppExceptionEvent) => void;
  [IFRAME_EVENT_TYPES.FLEXAPP_BOUNDARY_ERROR]?: (event: FlexAppBoundaryErrorEvent) => void;
  [IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI]?: (event: FlexAppFixWithAIEvent) => void;
  [IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION]?: (event: FlexAppNavigationEvent) => void;
}

interface UseIframeMessagesOptions {
  /** Whether to enable message listening */
  enabled?: boolean;
  /** Optional origin to validate messages from (for security) */
  allowedOrigin?: string;
  /** Individual event handlers */
  handlers?: IframeMessageHandlers;
  /** Catch-all handler for any iframe event */
  onAnyEvent?: (event: IframeEvent) => void;
}

/**
 * Hook for handling postMessage events from embedded iframes.
 * Provides a scalable architecture for registering event handlers.
 *
 * @example
 * ```tsx
 * useIframeMessages({
 *   enabled: true,
 *   handlers: {
 *     [IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION]: (event) => {
 *       console.log('Exception caught:', event.details);
 *     },
 *     [IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI]: (event) => {
 *       triggerAIFix(event.details);
 *     },
 *   },
 *   onAnyEvent: (event) => {
 *     // Log all events for debugging
 *     console.log('[iframe]', event.type, event);
 *   },
 * });
 * ```
 */
export function useIframeMessages(options: UseIframeMessagesOptions = {}) {
  const { enabled = true, allowedOrigin, handlers = {}, onAnyEvent } = options;

  // Use refs to avoid recreating the message handler on every render
  const handlersRef = useRef(handlers);
  const onAnyEventRef = useRef(onAnyEvent);

  // Update refs when handlers change
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    onAnyEventRef.current = onAnyEvent;
  }, [onAnyEvent]);

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      // Security: validate origin if specified
      if (allowedOrigin && event.origin !== allowedOrigin) {
        return;
      }

      const data = event.data;

      // Only process recognized iframe events
      if (!isIframeEvent(data)) {
        return;
      }

      // Call the catch-all handler if provided
      if (onAnyEventRef.current) {
        onAnyEventRef.current(data);
      }

      // Call the specific handler for this event type using type guards
      const handlers = handlersRef.current;
      if (isFlexAppException(data)) {
        handlers[IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION]?.(data);
      } else if (isFlexAppBoundaryError(data)) {
        handlers[IFRAME_EVENT_TYPES.FLEXAPP_BOUNDARY_ERROR]?.(data);
      } else if (isFlexAppFixWithAI(data)) {
        handlers[IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI]?.(data);
      } else if (isFlexAppNavigation(data)) {
        handlers[IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION]?.(data);
      }
    },
    [allowedOrigin]
  );

  useEffect(() => {
    if (!enabled) return;

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [enabled, handleMessage]);
}

/**
 * Default handlers that log events to console.
 * Useful for development and debugging.
 */
/** Helper to get timestamp from any iframe event */
function getEventTimestamp(event: IframeEvent): number {
  if ("capturedAt" in event) {
    return event.capturedAt;
  }
  if ("context" in event && event.context?.timestamp) {
    return event.context.timestamp;
  }
  return Date.now();
}

export function createDefaultIframeHandlers(): UseIframeMessagesOptions {
  return {
    onAnyEvent: (event) => {
      const timestamp = new Date(getEventTimestamp(event)).toISOString();
      console.log(`[iframe:${event.type}]`, timestamp, event);
    },
    handlers: {
      [IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION]: (event) => {
        console.log("[iframe:exception]", {
          origin: event.details.origin,
          message: event.details.message,
          file: event.details.file,
          line: event.details.line,
          stack: event.details.stack,
        });
      },
      [IFRAME_EVENT_TYPES.FLEXAPP_BOUNDARY_ERROR]: (event) => {
        console.log("[iframe:boundary-error]", {
          name: event.details.name,
          message: event.details.message,
          digest: event.details.digest,
          stack: event.details.stack,
        });
      },
      [IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI]: (event) => {
        console.log("[iframe:fix-with-ai] User requested AI fix for:", {
          name: event.details.name,
          message: event.details.message,
        });
      },
      [IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION]: (event) => {
        console.log("[iframe:navigation]", {
          path: event.route.path,
          href: event.route.href,
          query: event.route.query,
          initial: event.context.initial,
        });
      },
    },
  };
}
