'use client';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { FileTree } from "./file-tree";
import { useEffect, useState, useCallback, useRef } from "react";
import { FileHeader } from "./file-header";
import { MonacoCodeEditor } from "./MonacoCodeEditor";
import { SaveBar } from "./SaveBar";
import { NewFileDialog } from "./NewFileDialog";
import { saveProjectFile } from "@/lib/api/projects";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { useFiles, useFilesLoading, useFilesStore } from "@/stores/files-store";
import { Loader2 } from "lucide-react";
import { usePreviewActions } from "@/stores/preview-store";

export function CodeEditorPanel() {
  const generatedFiles = useFiles();
  const params = useParams();
  const projectId = params?.id as string;
  const isLoading = useFilesLoading();
  const updateFileContent = useFilesStore((state) => state.updateFileContent);
  const addFile = useFilesStore((state) => state.addFile);
  const { refreshIframe } = usePreviewActions();

  const [selectedFile, setSelectedFile] = useState<string | undefined>(undefined);
  const [editedContent, setEditedContent] = useState<string>("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [newFileDialogOpen, setNewFileDialogOpen] = useState(false);
  const [newFileBasePath, setNewFileBasePath] = useState<string | undefined>(undefined);

  const selected = generatedFiles.find((f) => f.path === selectedFile) || generatedFiles[0];
  const originalContentRef = useRef<string>("");

  // Default open app/layout.tsx if exists, otherwise first file
  useEffect(() => {
    if (!selectedFile && generatedFiles.length > 0) {
      const defaultFile = generatedFiles.find(f => f.path === "app/layout.tsx");
      setSelectedFile(defaultFile ? defaultFile.path : generatedFiles[0].path);
    }
  }, [selectedFile, generatedFiles]);

  // Reset edited content when file changes
  useEffect(() => {
    if (selected) {
      originalContentRef.current = selected.code;
      setEditedContent(selected.code);
      setHasUnsavedChanges(false);
      setSaveError(null);
    }
  }, [selected]);

  // Handle editor content changes
  const handleEditorChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      setEditedContent(value);
      setHasUnsavedChanges(value !== originalContentRef.current);
      setSaveError(null);
    }
  }, []);

  // Handle save
  const handleSave = useCallback(async () => {
    if (!selected || !projectId) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      await saveProjectFile({
        projectId,
        filePath: selected.path,
        content: editedContent,
      });

      // Update the original content reference
      originalContentRef.current = editedContent;
      setHasUnsavedChanges(false);
      toast.success("File saved successfully");
      updateFileContent(selected.path, editedContent);

      // Refresh the preview iframe to show latest changes
      refreshIframe();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to save file";
      setSaveError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  }, [selected, projectId, editedContent, updateFileContent, refreshIframe]);

  // Handle reset
  const handleReset = useCallback(() => {
    setEditedContent(originalContentRef.current);
    setHasUnsavedChanges(false);
    setSaveError(null);
    toast.info("Changes discarded");
  }, []);

  // Handle new file dialog
  const handleNewFile = useCallback((basePath?: string) => {
    setNewFileBasePath(basePath);
    setNewFileDialogOpen(true);
  }, []);

  // Handle create new file
  const handleCreateFile = useCallback(async (filePath: string) => {
    if (!projectId) {
      throw new Error("No project ID");
    }

    // Check if file already exists
    const existingFile = generatedFiles.find(f => f.path === filePath);
    if (existingFile) {
      throw new Error("File already exists");
    }

    // Create the file with empty content
    const content = "";

    await saveProjectFile({
      projectId,
      filePath,
      content,
    });

    // Add to store and select the new file
    addFile(filePath, content);
    setSelectedFile(filePath);
    toast.success(`File "${filePath}" created`);
  }, [projectId, generatedFiles, addFile]);

  // Keyboard shortcut for save (Cmd+S / Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        if (hasUnsavedChanges && !isSaving) {
          handleSave();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasUnsavedChanges, isSaving, handleSave]);

  // Show loader while files are being fetched
  if (isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading files...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <ResizablePanelGroup
        direction="horizontal"
        className="min-h-[600px] overflow-hidden"
      >

        <ResizablePanel defaultSize={25} minSize={20} maxSize={40}>
          <FileTree
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            generatedFiles={generatedFiles}
            onNewFile={handleNewFile}
          />
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Code Editor Panel */}
        <ResizablePanel defaultSize={75} minSize={40}>
          {selected && (
            <div className="h-full flex flex-col relative">
              <FileHeader
                file={selected}
                fileContent={editedContent}
              />
              <div className="flex-1 overflow-hidden flex h-full">
                <MonacoCodeEditor
                  hasAccess={true}
                  editorContent={editedContent}
                  showDiff={false}
                  previousContent={undefined}
                  handleEditorChange={handleEditorChange}
                  selectedFile={selected}
                />
              </div>
              {hasUnsavedChanges && (
                <SaveBar
                  onSave={handleSave}
                  onReset={handleReset}
                  isLoading={isSaving}
                  error={saveError}
                />
              )}
            </div>
          )}
        </ResizablePanel>

      </ResizablePanelGroup>

      <NewFileDialog
        open={newFileDialogOpen}
        onOpenChange={setNewFileDialogOpen}
        onCreateFile={handleCreateFile}
        basePath={newFileBasePath}
      />
    </div>
  );
}