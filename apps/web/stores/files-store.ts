"use client";

import { create } from "zustand";
import type { GeneratedFile } from "@/types/chat";
import { fetcher } from "@/lib/callApi";

interface FilesState {
    files: GeneratedFile[];
    isLoading: boolean;
    projectId: string | null;
    fetchFiles: (projectId: string) => Promise<void>;
    updateFileContent: (filePath: string, newContent: string) => void;
    addFile: (filePath: string, content: string) => void;
}

export const useFilesStore = create<FilesState>((set) => ({
    files: [],
    isLoading: false,
    projectId: null,
    fetchFiles: async (projectId: string) => {
        console.log("inside fetch files in store ======")
        set({ isLoading: true, projectId });

        try {
            const response = await fetcher(`/files/${projectId}`);
            const generatedFiles = response?.data || [];
            set({ files: generatedFiles, isLoading: false });
        } catch (error) {
            console.error("Failed to fetch files:", error);
            set({ isLoading: false });
        }
    },
    updateFileContent: (filePath: string, newContent: string) => {
        set((state) => ({
            files: state.files.map((file) =>
                file.path === filePath ? { ...file, code: newContent } : file,
            ),
        }));
    },
    addFile: (filePath: string, content: string) => {
        set((state) => ({
            files: [...state.files, { path: filePath, code: content }],
        }));
    },
}));

// Selector hooks for optimized subscriptions
export const useFiles = () => useFilesStore((state) => state.files);
export const useFilesLoading = () => useFilesStore((state) => state.isLoading);
export const useFetchFiles = () => useFilesStore((state) => state.fetchFiles);
