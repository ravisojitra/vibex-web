"use client";

import { Button } from "@/components/ui/button";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseConnectUrl } from "@/lib/api/supabase";

interface ConnectOrganizationButtonProps {
  onSuccess?: () => void;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
  showIcon?: boolean;
  onError?: (error: string) => void;
  redirectTo?: string;
  isConnecting?: boolean;
  setIsConnecting?: (isConnecting: boolean) => void;
}

/**
 * Reusable button component for connecting Supabase organizations
 * Handles OAuth flow and provides consistent UI across the app
 */
export function ConnectOrganizationButton({
  onSuccess,
  variant = "outline",
  size = "default",
  showIcon = true,
  onError,
  redirectTo = "/connect-popup",
  isConnecting,
  setIsConnecting,
}: ConnectOrganizationButtonProps) {
  const authWindowRef = useRef<Window | null>(null);

  // Listen for storage events from popup window
  useEffect(() => {
    const handleStorageChange = async (event: StorageEvent) => {
      if (event.key === "supabase-connection-status" && event.newValue) {
        try {
          const data = JSON.parse(event.newValue);
          if (data.connected) {
            setIsConnecting?.(false);

            // Close the auth window if still open
            if (authWindowRef.current && !authWindowRef.current.closed) {
              authWindowRef.current.close();
            }

            toast.success("Successfully connected to Supabase!");
            onSuccess?.();

            // Clean up
            localStorage.removeItem("supabase-connection-status");
          }
        } catch (error) {
          console.error("Error parsing connection status:", error);
          onError?.("Failed to parse connection status");
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [onSuccess, setIsConnecting, onError]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (authWindowRef.current && !authWindowRef.current.closed) {
        authWindowRef.current.close();
      }
    };
  }, []);

  const connect = useCallback(async () => {
    setIsConnecting?.(true);
    try {
      const response = await getSupabaseConnectUrl(redirectTo);

      if (response.success && response.data?.url) {
        // Open OAuth in popup window
        const width = 600;
        const height = 700;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;

        authWindowRef.current = window.open(
          response.data.url,
          "supabase-auth",
          `width=${width},height=${height},left=${left},top=${top}`
        );

        if (!authWindowRef.current) {
          throw new Error("Failed to open popup window");
        }
      } else {
        const errorMessage = response.error || "Failed to get connection URL";
        toast.error(errorMessage);
        onError?.(errorMessage);
        setIsConnecting?.(false);
      }
    } catch (error) {
      const errorMessage = "Failed to initiate Supabase connection";
      toast.error(errorMessage);
      console.error(error);
      onError?.(errorMessage);
      setIsConnecting?.(false);
    }
  }, [redirectTo, onError, setIsConnecting]);

  return (
    <Button
      disabled={isConnecting}
      onClick={connect}
      variant={variant}
      size={size}
    >
      {isConnecting ? (
        <>
          <Loader2Icon className="h-4 w-4 animate-spin" />
          Connecting...
        </>
      ) : (
        <>
          {showIcon && <PlusIcon className="h-4 w-4" />}
          Connect Organization
        </>
      )}
    </Button>
  );
}
