"use client";

import { create } from "zustand";
import type { DBProject } from "@/types/chat";

interface ProjectState {
    projectId: string | null;
    project: DBProject | null;
    setProject: (projectId: string, project: DBProject) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
    projectId: null,
    project: null,
    setProject: (projectId, project) => set({ projectId, project }),
}));

// Selector hooks for optimized subscriptions
export const useProjectId = () => useProjectStore((state) => state.projectId);
export const useProject = () => useProjectStore((state) => state.project);

// Initialize project (call this from your layout component)
export const initializeProject = (projectId: string, project: DBProject) => {
    useProjectStore.setState({ projectId, project });
};
