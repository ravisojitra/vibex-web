"use client";

import { useState, useCallback, useEffect } from "react";
import { ActionButtons } from "./action-buttons";
import { Button } from "../ui/button";
import { ChevronLeft, ChevronRight, DownloadIcon, Loader2 } from "lucide-react";
import { PREVIEW_TABS } from "@/constants";
import {
  usePreviewUrl,
  usePreviewNavigation
} from "@/stores/preview-store";
import { useParams } from "next/navigation";
import { downloadProjectCodebase } from "@/lib/api/projects";
import { useProject } from "@/stores/project-store";

interface ControlsRowProps {
  activeTab: string;
}

export function ControlsRow({ activeTab }: ControlsRowProps) {
  const params = useParams();
  const projectId = params?.id as string;
  const project = useProject();
  // Use preview store for navigation
  const previewUrl = usePreviewUrl();

  const {
    canGoBack,
    canGoForward,
    currentUrl,
    navigateBack,
    navigateForward,
    navigateToUrl,
  } = usePreviewNavigation();

  // Local state only for URL input
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [isDownloading, setIsDownloading] = useState(false);

  // Sync URL input with current URL from store
  useEffect(() => {
    setUrlInput(currentUrl);
  }, [currentUrl]);

  // Handle URL input changes
  const handleUrlChange = useCallback((newUrl: string) => {
    setUrlInput(newUrl);
  }, []);

  // Navigate to URL when Enter is pressed
  const handleUrlSubmit = useCallback(() => {
    if (!previewUrl || !urlInput) return;
    navigateToUrl(urlInput);
  }, [previewUrl, urlInput, navigateToUrl]);

  // Handle keyboard support for URL input
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleUrlSubmit();
    }
  }, [handleUrlSubmit]);

  // Download code as zip
  const handleDownloadCode = async () => {
    if (isDownloading) return;

    setIsDownloading(true);
    try {
      const blob = await downloadProjectCodebase(projectId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project?.name || 'project'}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download project codebase:', error);
      alert(error instanceof Error ? error.message : 'Failed to download project codebase');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex items-center gap-1 h-full">
      {activeTab === PREVIEW_TABS.PREVIEW && (
        <div className="flex items-center border border-border rounded-md gap-1 px-1 w-full h-full md:w-auto">
          <div className="flex items-center gap-1 border-r border-border pr-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={navigateBack}
              className="h-5 w-5"
              title="Go back"
              disabled={!canGoBack}
            >
              <ChevronLeft className="h-[14px] w-[14px]" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={navigateForward}
              className="h-5 w-5"
              title="Go forward"
              disabled={!canGoForward}
            >
              <ChevronRight className="h-[14px] w-[14px]" />
            </Button>
          </div>
          <div className="px-2 py-1.5 max-w-[300px] w-full h-[25px] flex items-center gap-1 text-[12px] border-r border-border">
            <input
              value={urlInput}
              onChange={(e) => handleUrlChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full outline-none ring-0"
              placeholder="Enter URL..."
            />
          </div>
          <ActionButtons
            projectId={projectId}
          />
        </div>
      )}

      {activeTab === PREVIEW_TABS.CODE && (
        <div className="flex items-center gap-1 px-1 w-full h-full md:w-auto">
          <div className="flex items-center gap-1 pr-1">
            <Button
              size="sm"
              variant="outline"
              className=" gap-1.5 text-xs h-6.5"
              title="Download Code"
              onClick={handleDownloadCode}
              disabled={isDownloading}
            >
              {isDownloading ? (
                <>
                  <Loader2 className="h-[14px] w-[14px] animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  Download Code
                  <DownloadIcon className="h-[14px] w-[14px]" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}