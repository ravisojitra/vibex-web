"use client";

import { CheckCircleIcon, RefreshCwIcon } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { ConnectOrganizationButton } from "./connect-organization-button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { useCallback, useEffect, useState, useRef } from "react";
import { SupabaseOrganization } from "@/types/supabase";
import { toast } from "sonner";
import { listConnectedOrganizations } from "@/lib/api/supabase";

/**
 * Organization Manager Component
 * Displays connected Supabase organizations and allows connecting new ones
 * Used in the settings page
 */
export function OrganizationManager() {
  const [organizations, setOrganizations] = useState<SupabaseOrganization[]>([]);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const previousOrgsCountRef = useRef<number>(0);

  const fetchOrganizations = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listConnectedOrganizations();

      if (response.success && response.data) {
        const newOrgs = response.data.organizations || [];
        previousOrgsCountRef.current = newOrgs.length;

        setConnected(response.data.connected);
        setOrganizations(newOrgs);
      } else {
        setConnected(false);
        setOrganizations([]);
      }
    } catch (error) {
      console.error("Error loading organizations:", error);
      toast.error("Failed to load organizations");
      setConnected(false);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchOrganizations();
    toast.success("Organizations refreshed!");
  }, [fetchOrganizations]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  return (
    <div className="space-y-6 w-full max-w-4xl mt-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Supabase Organizations</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Connect and manage your Supabase organizations
          </p>
        </div>
        <div className="flex gap-2">
          <ConnectOrganizationButton
            onSuccess={fetchOrganizations}
            onError={() => toast.error("Failed to connect to Supabase")}
            isConnecting={isConnecting}
            setIsConnecting={setIsConnecting}
          />
          <Button
            disabled={loading}
            onClick={refresh}
            variant="outline"
            size="icon"
          >
            <RefreshCwIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {loading && organizations.length === 0 ? (
        <div className="flex justify-center items-center py-12">
          <Spinner className="size-8" />
        </div>
      ) : !connected || organizations.length === 0 ? (
        <Card className="p-8">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">
              No organizations connected yet. Connect your Supabase account to get
              started.
            </p>
            <ConnectOrganizationButton
              onSuccess={fetchOrganizations}
              onError={() => toast.error("Failed to connect to Supabase")}
              variant="default"
              isConnecting={isConnecting}
              setIsConnecting={setIsConnecting}
            />
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {organizations.map((organization) => (
            <Card key={organization.id} className="relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border transition-all py-4 gap-0">
              <CardHeader className="px-4 flex flex-col gap-4 items-start justify-between w-full">
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex-1 min-w-0 space-y-2">
                    <CardTitle className="space-y-1">
                      <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary truncate">
                        {organization.organizationName}
                      </h3>
                    </CardTitle>
                  </div>
                  <div className="flex-shrink-0">
                    <CheckCircleIcon className="h-4 w-4 text-green-500" />
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
