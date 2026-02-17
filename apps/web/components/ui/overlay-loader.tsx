"use client";

import { Spinner } from "@/components/ui/spinner";

export const OverlayLoader = ({
  show,
  text = "Loading...",
}: {
  show: boolean;
  text?: string;
}) => {
  if (!show) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Spinner className="size-8" />
        <p className="text-lg">{text}</p>
      </div>
    </div>
  );
};
