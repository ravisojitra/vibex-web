"use client";
import type { ComponentProps } from "react";

import { type SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

export function SidebarToggle({
  className,
}: ComponentProps<typeof SidebarTrigger>) {
  const { toggleSidebar, open } = useSidebar();

  return !open && (
    <Button
      className={cn("h-8 px-2 md:h-fit md:px-2 text-lg", className)}
      data-testid="sidebar-toggle-button"
      onClick={toggleSidebar}
      variant="ghost"
    >
      My Projects
    </Button>
  );
}
