"use client";

import { memo, useEffect, useRef } from "react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  usePreviewUrl,
  usePreviewLoading,
  usePreviewError,
  usePreviewActions,
  useIframeHandlers,
  getPreviewLoadingMessage,
  useAIFix,
  usePreviewNavigation,
  useVisualInspector
} from "@/stores/preview-store";
import { useIsStreaming } from "@/stores/messages-store";
import { useParams } from "next/navigation";
import { DBProject } from "@/types/chat";
import { DeviceFrameset } from 'react-device-frameset';
import 'react-device-frameset/styles/marvel-devices.min.css';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import QRCode from "react-qr-code";
import { IFRAME_EVENT_TYPES } from "@/types/iframe-events";

// Utility function for Expo URL conversion
const convertToExpoUrl = (url: string): string => {
  return url.replace(/^https?:\/\//, 'exp://');
};

export const PreviewFrame = memo(function PreviewFrame({ chat }: { chat: DBProject }) {
  const params = useParams();
  const projectId = params?.id as string;

  // Preview store hooks
  const previewUrl = usePreviewUrl();
  const isLoading = usePreviewLoading();
  const error = usePreviewError();
  const { hardRefresh, clearError, refreshIframe } = usePreviewActions();
  const { setIframeRef, handleIframeLoad, handleIframeError, iframeKey } = useIframeHandlers();
  const { setCurrentNavigationUrl, requestAIFix } = useAIFix();

  // Get full store for loading message
  const loadingMessage = getPreviewLoadingMessage();
  const { updateNavigationFromIframe } = usePreviewNavigation();
  const { setHoveredElement, setSelectedElements, addSelectedElement, clearSelectedElements } = useVisualInspector();

  // Check if code generation is in progress
  const isStreaming = useIsStreaming();

  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Set iframe ref in store
  useEffect(() => {
    setIframeRef(iframeRef.current);
  }, [setIframeRef, iframeKey]); // Re-set when iframe key changes

  // Handle message events from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      // console.log("[iframe] Message received:", data);

      // Handle inspector events
      if (data?.event) {
        switch (data.event) {
          case "READY":
            console.log("[inspector] Ready");
            handleIframeLoad();
            break;

          case "MODE_CHANGED":
            console.log("[inspector] Mode changed:", data.active);
            // Mode is already synced via store
            break;

          case "HOVER":
            setHoveredElement(data.element ? {
              id: data.element.id || '',
              selector: data.element.selector || '',
              tag: data.element.tag,
              html: data.element.html,
              position: data.position
            } : null);
            break;

          case "SELECT":
            if (data.elements && data.elements.length > 0) {
              const elements = data.elements.map((el: { id?: string; selector?: string; tag?: string; html?: string; position?: { x: number; y: number } }) => ({
                id: el.id || '',
                selector: el.selector || '',
                tag: el.tag,
                html: el.html,
                position: el.position
              }));
              setSelectedElements(elements);
            } else if (data.element) {
              addSelectedElement({
                id: data.element.id || '',
                selector: data.element.selector || '',
                tag: data.element.tag,
                html: data.element.html,
                position: data.position
              });
            }
            break;

          case "DESELECT":
            clearSelectedElements();
            break;
        }
      }

      // Handle navigation events
      if (data?.type === 'navigation' && data?.pathname) {
        updateNavigationFromIframe(data.pathname);
      }

      // Handle AI fix requests
      if (data?.type === IFRAME_EVENT_TYPES.FLEXAPP_FIX_WITH_AI) {
        console.log("[iframe:fix-with-ai] Request received");
        requestAIFix(data.details?.message || '', data.details?.stack);
      }

      // Handle navigation tracking
      if (data?.type === IFRAME_EVENT_TYPES.FLEXAPP_NAVIGATION) {
        console.log("[iframe:navigation] User navigated to:", data.route?.href);
        setCurrentNavigationUrl(data.route?.href || null);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleIframeLoad, requestAIFix, setCurrentNavigationUrl, updateNavigationFromIframe, setHoveredElement, setSelectedElements, addSelectedElement, clearSelectedElements]);

  // Action handlers
  const handleRetry = () => {
    clearError();
    refreshIframe();
  };

  const handleHardRefresh = async () => {
    console.log("[preview] Hard refresh - restarting sandbox");
    await hardRefresh(projectId);
  };

  // Loading state
  if (isLoading && !previewUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{loadingMessage}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <div className="rounded-full bg-destructive/10 p-4">
            <AlertCircle className="h-8 w-8 text-destructive" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Preview Unavailable</h3>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleRetry} variant="outline" className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
            <Button onClick={handleHardRefresh} variant="default" className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Restart Sandbox
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // No preview URL state
  if (!previewUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <div className="rounded-full bg-muted p-4">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">No Preview Available</h3>
            <p className="text-sm text-muted-foreground">
              The preview environment is being set up. This may take a moment.
            </p>
          </div>
          <Button onClick={handleRetry} variant="outline" className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Check Again
          </Button>
        </div>
      </div>
    );
  }

  // Render preview
  const isMobile = chat.projectType === "mobile";
  const expoUrl = convertToExpoUrl(previewUrl);

  return (
    <div className={`relative h-full w-full flex flex-col ${isMobile ? 'bg-black/95' : 'bg-background'}`}>
      <div className={`flex-1 ${isMobile ? 'flex overflow-hidden' : 'h-full'}`}>
        {isMobile ? (
          <MobilePreview
            previewUrl={previewUrl}
            expoUrl={expoUrl}
            showOverlay={isLoading}
            loadingMessage={loadingMessage}
            iframeRef={iframeRef}
            iframeKey={iframeKey}
            onIframeLoad={handleIframeLoad}
            onIframeError={handleIframeError}
            isStreaming={isStreaming}
          />
        ) : (
          <DesktopPreview
            previewUrl={previewUrl}
            showOverlay={isLoading}
            loadingMessage={loadingMessage}
            iframeRef={iframeRef}
            iframeKey={iframeKey}
            onIframeLoad={handleIframeLoad}
            onIframeError={handleIframeError}
            isStreaming={isStreaming}
          />
        )}
      </div>
    </div>
  );
});

// Loading Overlay Component
const LoadingOverlay = memo(({
  loadingMessage,
  isDark = false
}: {
  loadingMessage: string;
  isDark?: boolean;
}) => (
  <div className={`absolute inset-0 z-10 flex flex-col items-center justify-center ${isDark ? 'bg-zinc-950' : 'bg-background/50 backdrop-blur-sm'
    }`}>
    <Loader2 className={`h-8 w-8 animate-spin mb-2 ${isDark ? 'text-zinc-400' : 'text-muted-foreground'
      }`} />
    <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-sm text-muted-foreground'}`}>
      {loadingMessage}
    </p>
  </div>
));

LoadingOverlay.displayName = 'LoadingOverlay';

// Mobile Preview Component
interface PreviewProps {
  previewUrl: string;
  showOverlay: boolean;
  loadingMessage: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  iframeKey: number;
  onIframeLoad: () => void;
  onIframeError: () => void;
  isStreaming?: boolean;
}

const MobilePreview = memo<PreviewProps & { expoUrl: string }>(({
  previewUrl,
  expoUrl,
  showOverlay,
  loadingMessage,
  iframeRef,
  iframeKey,
  onIframeLoad,
  onIframeError,
  isStreaming,
}) => (
  <>
    <div className="flex-1 flex items-start justify-center relative p-8 min-w-0 overflow-hidden">
      <div className="relative origin-top transform scale-[0.75] 2xl:scale-[0.85] mb-[-220px] 2xl:mb-[-130px]">
        <DeviceFrameset device="iPhone X" color="black">
          {showOverlay && (
            <LoadingOverlay loadingMessage={loadingMessage} isDark />
          )}
          <iframe
            key={iframeKey}
            ref={iframeRef}
            src={previewUrl}
            className="h-full w-full border-0 bg-white pt-[30px]"
            sandbox="allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
            allow="accelerometer; camera; encrypted-media; geolocation; gyroscope; microphone; midi; payment; usb; xr-spatial-tracking"
            onLoad={onIframeLoad}
            onError={onIframeError}
            title="Project Preview"
          />
        </DeviceFrameset>
        {/* Streaming overlay - only covers the device */}
        {isStreaming && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm rounded-[40px]">
            <Loader2 className="h-8 w-8 animate-spin text-zinc-400 mb-2" />
            <p className="text-sm text-zinc-400">Working on your app...</p>
          </div>
        )}
      </div>
      <QRCodePanel previewUrl={previewUrl} expoUrl={expoUrl} />
    </div>
  </>
));

MobilePreview.displayName = 'MobilePreview';

// Desktop Preview Component
const DesktopPreview = memo<PreviewProps>(({
  previewUrl,
  showOverlay,
  loadingMessage,
  iframeRef,
  iframeKey,
  onIframeLoad,
  onIframeError,
  isStreaming,
}) => (
  <div className="relative h-full w-full">
    {showOverlay && <LoadingOverlay loadingMessage={loadingMessage} />}
    {/* Streaming overlay - covers the iframe */}
    {isStreaming && (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-2" />
        <p className="text-sm text-muted-foreground">Working on your app...</p>
      </div>
    )}
    <iframe
      key={iframeKey}
      ref={iframeRef}
      src={previewUrl}
      className="h-full w-full border-0"
      sandbox="allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
      allow="accelerometer; camera; encrypted-media; geolocation; gyroscope; microphone; midi; payment; usb; xr-spatial-tracking"
      onLoad={onIframeLoad}
      onError={onIframeError}
      title="Project Preview"
    />
  </div>
));

DesktopPreview.displayName = 'DesktopPreview';

// QR Code Panel for Mobile
const QRCodePanel = memo(({ previewUrl, expoUrl, className }: { previewUrl: string; expoUrl: string; className?: string }) => (
  <div className={`w-[320px] border-l border-white/10 bg-zinc-950/50 p-6 flex flex-col gap-6 text-zinc-100 ${className || ''}`}>
    <div>
      <h2 className="text-lg font-semibold mb-4">Test on your phone</h2>
      <Tabs defaultValue="expo" className="w-full">
        <TabsList className="grid w-full grid-cols-2 bg-white/5 border border-white/5">
          <TabsTrigger
            value="expo"
            className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-zinc-400 hover:text-zinc-200"
          >
            Expo Go
          </TabsTrigger>
          <TabsTrigger
            value="web"
            className="data-[state=active]:bg-white/10 data-[state=active]:text-white text-zinc-400 hover:text-zinc-200"
          >
            Web
          </TabsTrigger>
        </TabsList>
        <TabsContent value="expo" className="mt-4 space-y-4">
          <QRCodeDisplay url={expoUrl} />
          <Instructions />
        </TabsContent>
        <TabsContent value="web" className="mt-4 space-y-4">
          <QRCodeDisplay url={previewUrl} />
          <Instructions />
        </TabsContent>
      </Tabs>
    </div>
    <div className="mt-auto rounded-lg border border-white/10 bg-white/5 p-4">
      <div className="flex gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 text-zinc-400" />
        <p className="text-xs text-zinc-400 leading-relaxed">
          Browser preview lacks native functions & looks different. Test on device for the best results.
        </p>
      </div>
    </div>
  </div>
));

QRCodePanel.displayName = 'QRCodePanel';

const QRCodeDisplay = memo(({ url }: { url: string }) => (
  <div className="aspect-square w-full rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center bg-white p-4">
    <div className="h-full w-full flex items-center justify-center">
      {url && (
        <QRCode
          value={url}
          size={256}
          style={{ height: "auto", maxWidth: "100%", width: "100%" }}
          viewBox="0 0 256 256"
        />
      )}
    </div>
  </div>
));

QRCodeDisplay.displayName = 'QRCodeDisplay';

const Instructions = memo(() => (
  <div className="space-y-3">
    <h3 className="font-medium">Scan QR code to test</h3>
    <div className="space-y-1">
      <p className="text-sm text-zinc-400">To test on your device:</p>
      <ol className="text-sm text-zinc-400 list-decimal list-inside space-y-1 ml-1">
        <li>Open Camera app</li>
        <li>Scan the QR code above</li>
      </ol>
    </div>
  </div>
));

Instructions.displayName = 'Instructions';