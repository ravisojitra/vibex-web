"use client";

import { useState } from "react";
import { SupabaseConnectionWizard } from "./supabase-connection-wizard";
import { createCloudSupabaseProject } from "@/lib/api/supabase";
import { toast } from "sonner";
import { OverlayLoader } from "@/components/ui/overlay-loader";
import { DatabaseSelectionModal } from "./database-selection-modal";
import { initializeProject } from "@/stores/project-store";
import { DBProject } from "@/types/chat";

interface DatabaseProjectConnectionProps {
  projectId: string;
}

type ConnectionStep = "select" | "wizard";

/**
 * Database Project Connection Component
 * Handles connecting a Supabase project to an existing VibeAgent project
 * Used in DatabasePanel when no project is bound yet
 * Updates the project store instead of refreshing the page for seamless UX
 */
export function DatabaseProjectConnection({
  projectId,
}: DatabaseProjectConnectionProps) {
  const [step, setStep] = useState<ConnectionStep>("select");
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("Setting up database...");

  const handleCloudDatabase = async () => {
    setLoading(true);
    setLoadingText("Creating cloud database...");

    try {
      const response = await createCloudSupabaseProject(projectId);

      if (response.success && response.data?.project) {
        // Update the store with the new binding
        initializeProject(projectId, response.data.project);
        toast.success("Cloud database created successfully");
      } else {
        toast.error(response.error || "Failed to create cloud database");
      }
    } catch (error) {
      toast.error("Failed to create cloud database");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectUserProject = () => {
    setStep("wizard");
  };

  const handleWizardComplete = (project?: DBProject) => {
    // Update the store with the new binding for seamless UX
    if (project) {
      initializeProject(projectId, project);
    }
    setStep("select");
  };

  const handleWizardBack = () => {
    setStep("select");
  };

  if (step === "wizard") {
    return (
      <div className="w-full max-w-2xl">
        <SupabaseConnectionWizard
          projectId={projectId}
          onComplete={handleWizardComplete}
          onBack={handleWizardBack}
        />
      </div>
    );
  }

  return (
    <>
      <OverlayLoader show={loading} text={loadingText} />

      <div className="flex flex-col gap-6 py-7 px-4 text-primary rounded-lg max-w-2xl w-full">
        <DatabaseSelectionModal
          onSelectCloud={handleCloudDatabase}
          onSelectUserProject={handleConnectUserProject}
        />
      </div>
    </>
  );
}
