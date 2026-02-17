/**
 * Types for iframe postMessage events from embedded preview applications
 */

// ─────────────────────────────────────────────────────────────────────────────
// Inbound Events (iframe → parent)
// ─────────────────────────────────────────────────────────────────────────────

// Event type constants
export const IFRAME_EVENT_TYPES = {
  FLEXAPP_EXCEPTION: "FLEXAPP_EXCEPTION",
  FLEXAPP_BOUNDARY_ERROR: "flexapp-boundary-error",
  FLEXAPP_FIX_WITH_AI: "flexapp-fix-with-ai",
  FLEXAPP_NAVIGATION: "FLEXAPP_NAVIGATION",
} as const;

export type IframeEventType = (typeof IFRAME_EVENT_TYPES)[keyof typeof IFRAME_EVENT_TYPES];

// Base event structure
export interface BaseIframeEvent {
  type: string;
  capturedAt: number;
}

// Exception details from runtime errors, promise rejections, or dev overlay
export interface FlexAppExceptionDetails {
  message: string;
  stack?: string;
  file?: string;
  line?: number;
  column?: number;
  origin: "runtime" | "promise" | "dev-overlay";
}

export interface FlexAppExceptionEvent extends BaseIframeEvent {
  type: typeof IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION;
  details: FlexAppExceptionDetails;
}

// Boundary error details from React error boundaries
export interface FlexAppBoundaryErrorDetails {
  message: string;
  stack?: string;
  digest?: string;
  name?: string;
}

export interface FlexAppBoundaryErrorEvent extends BaseIframeEvent {
  type: typeof IFRAME_EVENT_TYPES.FLEXAPP_BOUNDARY_ERROR;
  details: FlexAppBoundaryErrorDetails;
  client?: string;
}

// Fix with AI request
export interface FlexAppFixWithAIEvent extends BaseIframeEvent {
  type: typeof IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI;
  details: FlexAppBoundaryErrorDetails;
}

// Navigation event details
export interface FlexAppNavigationRoute {
  path: string;
  query: Record<string, string> | null;
  href: string;
}

export interface FlexAppNavigationContext {
  initial: boolean;
  timestamp: number;
  [key: string]: unknown; // appMeta spread
}

export interface FlexAppNavigationEvent {
  type: typeof IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION;
  route: FlexAppNavigationRoute;
  context: FlexAppNavigationContext;
}

// Union type of all iframe events
export type IframeEvent =
  | FlexAppExceptionEvent
  | FlexAppBoundaryErrorEvent
  | FlexAppFixWithAIEvent
  | FlexAppNavigationEvent;

// Type guard functions
export function isFlexAppException(event: unknown): event is FlexAppExceptionEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "type" in event &&
    event.type === IFRAME_EVENT_TYPES.FLEXAPP_EXCEPTION
  );
}

export function isFlexAppBoundaryError(event: unknown): event is FlexAppBoundaryErrorEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "type" in event &&
    event.type === IFRAME_EVENT_TYPES.FLEXAPP_BOUNDARY_ERROR
  );
}

export function isFlexAppFixWithAI(event: unknown): event is FlexAppFixWithAIEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "type" in event &&
    event.type === IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI
  );
}

export function isFlexAppNavigation(event: unknown): event is FlexAppNavigationEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "type" in event &&
    event.type === IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION
  );
}

export function isIframeEvent(event: unknown): event is IframeEvent {
  return (
    isFlexAppException(event) ||
    isFlexAppBoundaryError(event) ||
    isFlexAppFixWithAI(event) ||
    isFlexAppNavigation(event)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Outbound Commands (parent → iframe)
// ─────────────────────────────────────────────────────────────────────────────

export const IFRAME_CHANNEL = {
  INSPECTOR: "FLEXAPP_INSPECTOR",
} as const;

// Inspector command types
export type InspectorActivateCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "ACTIVATE";
  value: boolean;
};

export type InspectorHoverCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "HOVER_ELEMENT";
  elementId: string | null;
};

export type InspectorScrollCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "SCROLL_BY";
  dx: number;
  dy: number;
};

export type InspectorApplyStylesCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "APPLY_STYLES";
  elementId: string;
  styles: Record<string, string>;
};

export type InspectorApplyImageCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "APPLY_IMAGE";
  elementId: string;
  src: string;
};

export type InspectorPreviewFontCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "PREVIEW_FONT";
  elementId: string;
  font: string;
};

export type InspectorClearStylesCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "CLEAR_STYLES";
  elementId: string;
};

export type InspectorResizeCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "RESIZE";
  elementId: string;
  width: number;
  height: number;
};

export type InspectorRemoveSelectedCommand = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  action: "REMOVE_SELECTED";
  elementId: string;
};

// Union of all inspector commands
export type InspectorCommand =
  | InspectorActivateCommand
  | InspectorHoverCommand
  | InspectorScrollCommand
  | InspectorApplyStylesCommand
  | InspectorApplyImageCommand
  | InspectorPreviewFontCommand
  | InspectorClearStylesCommand
  | InspectorResizeCommand
  | InspectorRemoveSelectedCommand;

// ─────────────────────────────────────────────────────────────────────────────
// Inspector Inbound Events (iframe → parent)
// ─────────────────────────────────────────────────────────────────────────────

export interface InspectorElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface InspectorComputedStyles {
  fontSize: string;
  color: string;
  fontWeight: string;
  fontFamily: string;
  fontStyle: string;
  textAlign: string;
  textDecoration: string;
  lineHeight: string;
  letterSpacing: string;
  backgroundColor: string;
  backgroundImage: string;
  borderRadius: string;
  opacity: string;
  padding: string;
  margin: string;
  display: string;
  flexDirection: string;
  alignItems: string;
  justifyContent: string;
  gap: string;
  width: string;
  height: string;
}

export interface InspectorElementInfo {
  id: string;
  tag: string;
  rect: InspectorElementRect;
  editable: boolean;
  styles: InspectorComputedStyles;
  className: string;
  src?: string;
}

export interface InspectorSourceLocation {
  file: string;
  line: number;
  col: number;
}

// Inspector events from iframe
export type InspectorReadyEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "READY";
};

export type InspectorModeChangedEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "MODE_CHANGED";
  active: boolean;
};

export type InspectorHoverEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "HOVER";
  element: InspectorElementInfo | null;
};

export type InspectorSelectEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "SELECT";
  element?: InspectorElementInfo; // Legacy single element
  elements?: InspectorElementInfo[]; // New multiple elements support
  position: { x: number; y: number };
};

export type InspectorDeselectEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "DESELECT";
};

export type InspectorTextEditEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "TEXT_EDIT";
  elementId: string;
  before: string;
  after: string;
  source: InspectorSourceLocation;
};

export type InspectorStyleCommitEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "STYLE_COMMIT";
  elementId: string;
  styles: Record<string, string>;
  source: InspectorSourceLocation;
  className: string;
};

export type InspectorImageCommitEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "IMAGE_COMMIT";
  elementId: string;
  before: string;
  after: string;
  source: InspectorSourceLocation;
};

export type InspectorResizeCommitEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "RESIZE_COMMIT";
  elementId: string;
  width: string;
  height: string;
  source: InspectorSourceLocation;
};

export type InspectorPositionUpdateEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "POSITION_UPDATE";
  elementId: string;
  rect: InspectorElementRect;
};

export type InspectorScrollStartEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "SCROLL_START";
};

export type InspectorScrollEndEvent = {
  channel: typeof IFRAME_CHANNEL.INSPECTOR;
  event: "SCROLL_END";
};

// Union of all inspector events
export type InspectorEvent =
  | InspectorReadyEvent
  | InspectorModeChangedEvent
  | InspectorHoverEvent
  | InspectorSelectEvent
  | InspectorDeselectEvent
  | InspectorTextEditEvent
  | InspectorStyleCommitEvent
  | InspectorImageCommitEvent
  | InspectorResizeCommitEvent
  | InspectorPositionUpdateEvent
  | InspectorScrollStartEvent
  | InspectorScrollEndEvent;

// Type guard for inspector events
export function isInspectorEvent(event: unknown): event is InspectorEvent {
  return (
    typeof event === "object" &&
    event !== null &&
    "channel" in event &&
    event.channel === IFRAME_CHANNEL.INSPECTOR &&
    "event" in event
  );
}
