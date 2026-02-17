"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
  CheckCircleIcon,
  ArrowLeftIcon,
  ExternalLinkIcon,
  RefreshCwIcon,
} from "lucide-react";
import type { OrganizationWithProjects, SupabaseProject } from "@/types/supabase";
import { listSupabaseOrgWithProjects, selectSupabaseProject } from "@/lib/api/supabase";
import { Spinner } from "@/components/ui/spinner";
import { ConnectOrganizationButton } from "./connect-organization-button";
import { DBProject } from "@/types/chat";

interface SupabaseConnectionWizardProps {
  projectId: string;
  onComplete: (project?: DBProject) => void;
  onBack?: () => void;
}


type WizardStep = "connect" | "selectProject";

/**
 * Supabase Connection Wizard
 * Guides users through connecting their Supabase organization and selecting a project
 * Reusable across different flows (before project creation, after project creation, etc.)
 */
export function SupabaseConnectionWizard({
  projectId,
  onComplete,
  onBack,
}: SupabaseConnectionWizardProps) {
  const [step, setStep] = useState<WizardStep>("connect");
  const shouldRefreshOnFocus = useRef(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [loadingOrgs, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [organizationsWithProjects, setOrganizationsWithProjects] = useState<OrganizationWithProjects[]>([]);

  const fetchOrganizationsWithProjects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listSupabaseOrgWithProjects();

      if (response.success && response.data) {
        setConnected(response.data.connected);
        setOrganizationsWithProjects(response.data.organizations || []);
      } else {
        setConnected(false);
        setOrganizationsWithProjects([]);
      }
    } catch (error) {
      console.error("Error loading organizations:", error);
      toast.error("Failed to load organizations and projects");
      setConnected(false);
      setOrganizationsWithProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrganizationsWithProjects();
  }, [fetchOrganizationsWithProjects]);

  // Check if user already has organizations connected
  useEffect(() => {
    if (connected && organizationsWithProjects.length > 0) {
      setStep("selectProject");
    } else if (!connected) {
      setStep("connect");
    }
  }, [connected, organizationsWithProjects.length]);

  const handleProjectSelect = async (projectRef: string, organizationId: string) => {
    try {
      const response = await selectSupabaseProject(projectId, projectRef, organizationId);

      if (response.success) {
        toast.success("Supabase project connected successfully");
        onComplete(response.data?.project);
      } else {
        toast.error(response.error || "Failed to connect project");
      }
    } catch (error) {
      toast.error("Failed to connect project");
      console.error(error);
    }
  };

  const handleBack = () => {
    onBack?.();
  };

  // Handle create project button click
  const handleCreateProject = (orgId: string) => {
    shouldRefreshOnFocus.current = true;
    window.open(`https://supabase.com/dashboard/new/${orgId}`, "_blank");
    toast.info("Create your project and return to this tab to see it");
  };

  // Refresh projects when user returns to tab
  const refreshProjects = useCallback(async () => {
    if (!shouldRefreshOnFocus.current) return;

    try {
      await fetchOrganizationsWithProjects();
      shouldRefreshOnFocus.current = false;
    } catch (error) {
      console.error("Error refreshing projects:", error);
    }
  }, [fetchOrganizationsWithProjects]);

  // Listen for window focus to refresh projects
  useEffect(() => {
    const handleFocus = () => {
      refreshProjects();
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refreshProjects]);

  return (
    <div className="flex flex-col items-center justify-center rounded-lg text-primary">
      {/* Header with back button */}
      <div className="w-full max-w-4xl">
        <Button variant="ghost" onClick={handleBack} className="hover:!bg-transparent hover:gap-2.5 !p-0 h-6">
          <ArrowLeftIcon className="size-4" />
          Back
        </Button>
      </div>

      <div className="text-center space-y-1 max-w-xl">
        <h2 className="text-xl font-bold">Connect Supabase Project</h2>
        <p className="text-sm text-muted-foreground">
          {step === "connect" && "Connect your Supabase account to get started"}
          {step === "selectProject" && "Select a project to connect"}
        </p>
      </div>

      <div className="w-full max-w-4xl mt-6">
        {loadingOrgs && step === "connect" &&
          <div className="flex justify-center items-center py-12">
            <Spinner className="size-8" />
          </div>
        }
        {/* Step 1: Connect Supabase Account */}
        {step === "connect" && !loadingOrgs && (
          <div className="flex flex-col items-center gap-4 py-12">
            <div className="text-center space-y-2 mb-4">
              <p className="text-sm text-muted-foreground max-w-md">
                You&apos;ll be redirected to Supabase to authorize access to your
                organizations and projects
              </p>
            </div>
            <ConnectOrganizationButton
              onSuccess={fetchOrganizationsWithProjects}
              onError={() => toast.error("Failed to connect to Supabase")}
              redirectTo="/connect-popup"
              variant="default"
              size="lg"
              isConnecting={isConnecting}
              setIsConnecting={setIsConnecting}
            />
            {isConnecting && (
              <p className="text-xs text-muted-foreground mt-2">
                Complete authentication in the popup window
              </p>
            )}
          </div>
        )}

        {/* Step 2: Select Project */}
        {step === "selectProject" && (
          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
            {!loadingOrgs && organizationsWithProjects?.length > 0 && (
              <div className="flex gap-2 justify-end">
                <ConnectOrganizationButton
                  onSuccess={fetchOrganizationsWithProjects}
                  onError={() => toast.error("Failed to connect to Supabase")}
                  isConnecting={isConnecting}
                  setIsConnecting={setIsConnecting}
                />
                <Button
                  disabled={loadingOrgs}
                  onClick={() => fetchOrganizationsWithProjects()}
                  variant="outline"
                  size="icon"
                >
                  <RefreshCwIcon
                    className={`size-4 ${loadingOrgs ? "animate-spin" : ""}`}
                  />
                </Button>
              </div>
            )}
            {loadingOrgs ? (
              <div className="flex justify-center items-center py-12">
                <Spinner className="size-8" />
              </div>
            ) : organizationsWithProjects.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No organizations or projects found</p>
                <ConnectOrganizationButton
                  onSuccess={fetchOrganizationsWithProjects}
                  onError={() => toast.error("Failed to connect to Supabase")}
                  isConnecting={isConnecting}
                  setIsConnecting={setIsConnecting}
                />
              </div>
            ) : (
              organizationsWithProjects.map(({ organization, projects }) => {
                const activeProjects = projects?.filter((project) => project.status === "ACTIVE_HEALTHY")
                return (
                  <div key={organization.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-base">{organization.organizationName}</h3>
                        <span className="text-xs text-muted-foreground">
                          ({activeProjects.length} {activeProjects.length === 1 ? "project" : "projects"})
                        </span>
                      </div>
                      <Button
                        onClick={() => handleCreateProject(organization.organizationId)}
                        variant="ghost"
                        size="sm"
                        className="gap-2"
                      >
                        <ExternalLinkIcon className="size-4" />
                        Create Project
                      </Button>
                    </div>

                    {activeProjects.length === 0 ? (
                      <div className="flex flex-col gap-3">
                        <p className="text-xs text-muted-foreground">
                          No active projects in this organization
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {activeProjects.map((project: SupabaseProject) => (
                          <Card
                            key={project.id}
                            className="cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border transition-all py-2 gap-0"
                            onClick={() =>
                              handleProjectSelect(project.ref, organization.organizationId)
                            }
                          >
                            <CardHeader className="px-4 flex flex-col gap-4 items-start justify-between w-full">
                              <div className="flex items-start justify-between gap-2 w-full">
                                <div className="flex-1 min-w-0 space-y-2">
                                  <CardTitle className="space-y-1">
                                    <h3 className="font-normal text-base sm:text-md leading-[120%] text-primary truncate">
                                      {project.name}
                                    </h3>
                                  </CardTitle>
                                  {/* <CardDescription className="text-xs">
                                    {project.ref} • {project.region}
                                  </CardDescription> */}
                                </div>
                                <div className="flex-shrink-0">
                                  <CheckCircleIcon className="size-4 " />
                                </div>
                              </div>
                            </CardHeader>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
