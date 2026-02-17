"use client";

import type { UseChatHelpers } from "@ai-sdk/react";
import { Trigger } from "@radix-ui/react-select";
import type { UIMessage } from "ai";
import equal from "fast-deep-equal";
import {
  type ChangeEvent,
  type Dispatch,
  memo,
  type SetStateAction,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { useLocalStorage, useWindowSize } from "usehooks-ts";
import { saveChatModelAsCookie } from "@/actions/queries";
import { SelectItem } from "@/components/ui/select";
import { cn, getSourceContext } from "@/lib/utils";
// import { myProvider } from "@/lib/ai/providers";
import type { Attachment, ChatMessage, AppUsage, VisibilityType, GeneratedFile } from "@/types/chat";
import {
  PromptInput,
  PromptInputModelSelect,
  PromptInputModelSelectContent,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "./elements/prompt-input";
import {
  ChevronDownIcon,
  CpuIcon,
  PaperclipIcon,
  StopIcon,
} from "@/constants/icons";
import { PreviewAttachment } from "./preview-attachment";
import { Button } from "../ui/button";
import { chatModels } from "@/constants/models";
import { PLATFORMS } from "@/constants";
import { fetcher } from "@/lib/callApi";
import { Link, X } from "lucide-react";
import { getFileIcon } from "@/components/project/codeEditor/file-icons";
import type { Action } from "@/types/actions";
import { ActionsPalette, ActionChip, CreateActionDialog, useActions } from "@/components/actions";
import { useVisualInspector } from "@/stores/preview-store";
import { useFiles } from "@/stores/files-store";
import { FolderIcon, ImageIcon, Search } from "lucide-react";
import { useAssets } from "@/hooks/use-assets";
import type { Asset } from "@/lib/api/assets";
import { Badge } from "@/components/ui/badge";

// Patterns to ignore in file picker
const IGNORE_PATTERNS = [
  'node_modules',
  'bun.lock',
  'package-lock.json',
  '.next',
  '.git',
  'dist',
  'build',
  'next-env.d.ts',
];

const IGNORE_EXTENSIONS = [
  '.ico',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
];

type FileOrFolder = {
  path: string;
  name: string;
  isFolder: boolean;
};

// Helper to highlight search term matches in text
function HighlightMatch({ text, searchTerm }: { text: string; searchTerm: string }) {
  if (!searchTerm) {
    return <>{text}</>;
  }

  const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === searchTerm.toLowerCase() ? (
          <mark key={index} className="bg-yellow-500/30 text-inherit rounded-sm">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </>
  );
}

// Helper to render text with highlighted @mentions
// Only highlights @mentions that are at the start of text or preceded by whitespace
// This prevents highlighting email addresses like user@gmail.com
function HighlightedText({ text }: { text: string }) {
  // Split on @mentions that are preceded by start or whitespace
  // Uses capturing groups to keep both the whitespace and the mention
  const parts = text.split(/((?:^|(?<=\s))@(?:\/images\/[a-zA-Z0-9\-_\.]+|[a-zA-Z0-9\-_\.\/]+))/g);

  return (
    <>
      {parts.map((part, index) => {
        // Asset mention: @/images/...
        if (part.startsWith('@/images/')) {
          return (
            <mark
              key={index}
              className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-sm"
            >
              {part}
            </mark>
          );
        }
        // File mention: @path/to/file (must start with @ and have content after)
        if (part.startsWith('@') && part.length > 1 && !part.includes('@', 1)) {
          return (
            <mark
              key={index}
              className="bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-sm"
            >
              {part}
            </mark>
          );
        }
        // Regular text - keep same color as textarea would have
        return <span key={index} className="text-foreground">{part}</span>;
      })}
    </>
  );
}

function PureMultimodalInput({
  chatId,
  input,
  setInput,
  status,
  stop,
  attachments,
  setAttachments,
  messages,
  setMessages,
  sendMessage,
  className,
  selectedVisibilityType,
  selectedModelId,
  onModelChange,
  selectedPlatformId,
  onPlatformChange,
  showPlatformSelector,
  usage,
  selectedActions,
  setSelectedActions,
  availableFiles,
  placeholder
}: {
  chatId: string;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  status: UseChatHelpers<ChatMessage>["status"];
  stop: () => void;
  attachments: Attachment[];
  setAttachments: Dispatch<SetStateAction<Attachment[]>>;
  messages: UIMessage[];
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  className?: string;
  selectedVisibilityType: VisibilityType;
  selectedModelId: string;
  onModelChange?: (modelId: string) => void;
  selectedPlatformId?: string;
  onPlatformChange?: (platformId: string) => void;
  showPlatformSelector?: boolean;
  usage?: AppUsage;
  selectedActions: Action[];
  setSelectedActions: Dispatch<SetStateAction<Action[]>>;
  availableFiles: GeneratedFile[];
  placeholder: string
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { width } = useWindowSize();
  const { selectedElements, removeSelectedElement: removeElement, clearSelectedElements: clearElements, disable: disableVisualInspector } = useVisualInspector();
  const files = useFiles();

  // Fetch assets for the project
  const { assets } = useAssets(chatId);

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "80px";
    }
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      adjustHeight();
    }
  }, [adjustHeight]);

  const resetHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "80px";
    }
  }, []);

  // Actions state (replaces integrations)
  const [showActions, setShowActions] = useState(false);
  const [actionSearchTerm, setActionSearchTerm] = useState("");
  const [showCreateActionDialog, setShowCreateActionDialog] = useState(false);
  const [editingAction, setEditingAction] = useState<Action | null>(null);
  const { saveCustomAction } = useActions();

  // File/Asset picker state
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [fileSearchTerm, setFileSearchTerm] = useState("");
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [activePickerTab, setActivePickerTab] = useState<'files' | 'assets'>('files');
  const [activeAssetIndex, setActiveAssetIndex] = useState(0);

  // Compute dynamic placeholder based on selected action
  const dynamicPlaceholder = useMemo(() => {
    if (status === "submitted" || status === "streaming") {
      return "Generating response...";
    }

    const action = selectedActions[0];
    if (action?.inputHint) {
      const hint = action.inputHint;
      const examples = action.inputExamples;
      if (examples?.length) {
        return `${hint} (e.g., ${examples.join(", ")})`;
      }
      return hint;
    }

    return placeholder || `Send a message (type "/" for actions, "@" for files)...`;
  }, [status, selectedActions, placeholder]);

  // Filter and sort files/folders based on search term
  const filteredFilesAndFolders = useMemo((): FileOrFolder[] => {
    const searchLower = fileSearchTerm.toLowerCase();

    // Helper to check if path should be ignored
    const shouldIgnore = (filePath: string): boolean => {
      const pathParts = filePath.split('/');

      // Check if any part of the path matches ignore patterns
      for (const part of pathParts) {
        if (IGNORE_PATTERNS.includes(part)) {
          return true;
        }
      }

      // Check file extension
      const fileName = pathParts[pathParts.length - 1] || '';
      const ext = fileName.includes('.') ? `.${fileName.split('.').pop()?.toLowerCase()}` : '';
      if (ext && IGNORE_EXTENSIONS.includes(ext)) {
        return true;
      }

      return false;
    };

    // Extract unique folders from file paths
    const folderSet = new Set<string>();
    availableFiles.forEach((file) => {
      if (shouldIgnore(file.path)) return;

      const parts = file.path.split('/');
      // Build folder paths progressively
      for (let i = 1; i < parts.length; i++) {
        const folderPath = parts.slice(0, i).join('/');
        if (folderPath && !shouldIgnore(folderPath)) {
          folderSet.add(folderPath);
        }
      }
    });

    // Filter files (excluding ignored ones)
    const filteredFiles = availableFiles.filter((file) => {
      if (shouldIgnore(file.path)) return false;

      const fileName = file.path.split('/').pop()?.toLowerCase() || '';
      const pathLower = file.path.toLowerCase();
      return fileName.includes(searchLower) || pathLower.includes(searchLower);
    });

    // Filter folders
    const filteredFolders = Array.from(folderSet).filter((folderPath) => {
      const folderName = folderPath.split('/').pop()?.toLowerCase() || '';
      const pathLower = folderPath.toLowerCase();
      return folderName.includes(searchLower) || pathLower.includes(searchLower);
    });

    // Convert to FileOrFolder type
    const files: FileOrFolder[] = filteredFiles.map((file) => ({
      path: file.path,
      name: file.path.split('/').pop() || file.path,
      isFolder: false,
    }));

    const folders: FileOrFolder[] = filteredFolders.map((folderPath) => ({
      path: folderPath,
      name: folderPath.split('/').pop() || folderPath,
      isFolder: true,
    }));

    // Combine and sort: folders first, then files, with name matches prioritized
    const combined = [...folders, ...files];

    return combined.sort((a, b) => {
      // Folders first
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;

      // Within same type, prioritize name matches
      const aNameMatch = a.name.toLowerCase().includes(searchLower);
      const bNameMatch = b.name.toLowerCase().includes(searchLower);

      if (aNameMatch && !bNameMatch) return -1;
      if (!aNameMatch && bNameMatch) return 1;

      return a.path.localeCompare(b.path);
    }).slice(0, 20); // Limit to 20 results
  }, [availableFiles, fileSearchTerm]);

  // Filter assets based on search term
  const filteredAssets = useMemo((): Asset[] => {
    const searchLower = fileSearchTerm.toLowerCase();
    return assets.filter(asset =>
      asset.filename.toLowerCase().includes(searchLower)
    ).slice(0, 20); // Limit to 20 results
  }, [assets, fileSearchTerm]);

  const selectAction = useCallback((action: Action) => {
    if (!selectedActions.some((a) => a.id === action.id)) {
      setSelectedActions((prev) => [...prev, action]);
    }

    // Remove the "/search" text from the input
    const match = input.match(/(?:^|\s)\/([a-zA-Z0-9\-\s]*)$/);
    if (match && match.index !== undefined) {
      const prefix = input.substring(0, match.index);
      const space = match[0].startsWith(" ") ? " " : "";
      const newValue = prefix + space;
      setInput(newValue.trim());
      if (textareaRef.current) {
        textareaRef.current.value = newValue.trim();
      }
    }

    setShowActions(false);
    setActionSearchTerm("");
  }, [input, selectedActions, setInput, setSelectedActions]);

  const selectFileOrFolder = useCallback((item: FileOrFolder) => {
    // Replace the "@search" with "@filepath " inline in the textarea
    const match = input.match(/(?:^|\s)@([a-zA-Z0-9\-_\.\/]*)$/);
    if (match && match.index !== undefined) {
      const prefix = input.substring(0, match.index);
      const space = match[0].startsWith(" ") ? " " : "";
      // Insert the file path with @ prefix inline
      const newValue = prefix + space + `@${item.path} `;
      setInput(newValue);
      if (textareaRef.current) {
        textareaRef.current.value = newValue;
        // Move cursor to end
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newValue.length, newValue.length);
      }
    }

    setShowFilePicker(false);
    setFileSearchTerm("");
    setActiveFileIndex(0);
    setActivePickerTab('files');
  }, [input, setInput]);

  // Select an asset and insert its sandbox path
  const selectAsset = useCallback((asset: Asset) => {
    const match = input.match(/(?:^|\s)@([a-zA-Z0-9\-_\.\/]*)$/);
    if (match && match.index !== undefined) {
      const prefix = input.substring(0, match.index);
      const space = match[0].startsWith(" ") ? " " : "";
      // Insert sandbox path: /images/{filename}
      const newValue = prefix + space + `@/images/${asset.filename} `;
      setInput(newValue);
      if (textareaRef.current) {
        textareaRef.current.value = newValue;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newValue.length, newValue.length);
      }
    }

    setShowFilePicker(false);
    setFileSearchTerm("");
    setActiveAssetIndex(0);
    setActivePickerTab('files');
  }, [input, setInput]);

  const [localStorageInput, setLocalStorageInput] = useLocalStorage(
    "input",
    ""
  );

  useEffect(() => {
    if (textareaRef.current) {
      const domValue = textareaRef.current.value;
      // Prefer DOM value over localStorage to handle hydration
      const finalValue = domValue || localStorageInput || "";
      setInput(finalValue);
      adjustHeight();
    }
    // Only run once after hydration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adjustHeight, localStorageInput, setInput]);

  useEffect(() => {
    setLocalStorageInput(input);
  }, [input, setLocalStorageInput]);

  // Clear state when on home page (empty chatId) or when chatId changes
  useEffect(() => {
    if (!chatId) {
      // On home page, clear visual selections and localStorage input
      clearElements();
      setLocalStorageInput("");
      setInput("");
      setSelectedActions([]);
    }
  }, [chatId, clearElements, setLocalStorageInput, setInput, setSelectedActions]);

  const handleInput = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    setInput(value);

    // Check for "/" trigger (actions)
    const slashMatch = value.match(/(?:^|\s)\/([a-zA-Z0-9\-\s]*)$/);
    if (slashMatch) {
      setShowActions(true);
      setActionSearchTerm(slashMatch[1] ?? "");
      setShowFilePicker(false);
    } else {
      setShowActions(false);
      setActionSearchTerm("");
    }

    // Check for "@" trigger (file/asset mentions)
    // Note: No spaces in character class - picker closes once user types a space after the mention
    const atMatch = value.match(/(?:^|\s)@([a-zA-Z0-9\-_\.\/]*)$/);
    if (atMatch) {
      const isNewPicker = !showFilePicker;
      setShowFilePicker(true);
      setFileSearchTerm(atMatch[1] ?? "");
      setShowActions(false);

      // Only reset tab and indices when picker first opens, not on every keystroke
      if (isNewPicker) {
        setActivePickerTab('files');
        setActiveFileIndex(0);
        setActiveAssetIndex(0);
      }
    } else {
      setShowFilePicker(false);
      setFileSearchTerm("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Actions palette handles its own keyboard navigation
    // Just close on Escape if actions are showing
    if (showActions) {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowActions(false);
        return;
      }
    }

    // Handle file/asset picker navigation
    if (showFilePicker) {
      const currentList = activePickerTab === 'files' ? filteredFilesAndFolders : filteredAssets;
      const currentIndex = activePickerTab === 'files' ? activeFileIndex : activeAssetIndex;
      const setCurrentIndex = activePickerTab === 'files' ? setActiveFileIndex : setActiveAssetIndex;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (currentList.length > 0) {
          setCurrentIndex((prev) => (prev + 1) % currentList.length);
        }
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (currentList.length > 0) {
          setCurrentIndex((prev) => (prev - 1 + currentList.length) % currentList.length);
        }
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (activePickerTab === 'files' && filteredFilesAndFolders.length > 0) {
          const selectedItem = filteredFilesAndFolders[activeFileIndex];
          if (selectedItem) {
            selectFileOrFolder(selectedItem);
          }
        } else if (activePickerTab === 'assets' && filteredAssets.length > 0) {
          const selectedAsset = filteredAssets[activeAssetIndex];
          if (selectedAsset) {
            selectAsset(selectedAsset);
          }
        }
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        // Switch between tabs and reset indices
        setActivePickerTab((prev) => prev === 'files' ? 'assets' : 'files');
        setActiveFileIndex(0);
        setActiveAssetIndex(0);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setShowFilePicker(false);
        setActivePickerTab('files');
        return;
      }
    }

    if (e.key === "Enter") {
      if (e.nativeEvent.isComposing || e.shiftKey) return;
      e.preventDefault();
      submitForm();
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadQueue, setUploadQueue] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const submitForm = useCallback(() => {
    if (messages.length > 0) { window.history.replaceState({}, "", `/project/${chatId}`); }

    // Transform visual selections to required format
    const visualSelections = selectedElements.length > 0 ? selectedElements.map((element) => {
      // Parse element ID: "app/page.tsx:8:16" -> file, line, column
      const parts = element.id.split(':');
      const file = parts[0] || '';
      const line = parseInt(parts[1] || '0', 10);
      const column = parseInt(parts[2] || '0', 10);
      const sourceContext = getSourceContext(files, file, line);

      return {
        type: "data-refinement-element" as const,
        data: {
          sourceContext,
          line,
          column,
          componentName: element.tag,
          file,
        },
      };
    }) : [];

    // Transform selected actions to data-action-reference parts
    const actionParts = selectedActions.map((action) => ({
      type: "data-action-reference" as const,
      data: {
        actionId: action.id,
        actionName: action.name,
        actionIcon: action.icon,
        category: action.category,
        promptTemplate: action.promptTemplate,
        systemInstructions: action.systemInstructions,
        description: action.description,
        userInput: input, // The text user typed accompanies the action
      },
    }));

    // Parse asset mentions from the input text (e.g., @/images/logo.png)
    // Only match @mentions preceded by whitespace or at start (not in emails)
    const assetMentionRegex = /(?:^|\s)(@\/images\/[a-zA-Z0-9\-_\.]+)/g;
    const assetMentions = [...input.matchAll(assetMentionRegex)].map(m => m[1]).filter((m): m is string => !!m);
    const assetReferences = assetMentions.map((mention) => {
      const filename = mention.replace('@/images/', '');
      const asset = assets.find(a => a.filename === filename);

      return {
        type: "data-asset-reference" as const,
        data: {
          path: `/images/${filename}`,  // Sandbox path
          filename,
          url: asset?.url || null,      // Public URL for display
        },
      };
    });

    // Parse file mentions from the input text (e.g., @path/to/file.tsx)
    // Only match @mentions preceded by whitespace or at start (not in emails)
    // Exclude asset mentions (those starting with @/images/)
    const fileMentionRegex = /(?:^|\s)(@[a-zA-Z0-9\-_\.\/]+)/g;
    const allMentions = [...input.matchAll(fileMentionRegex)].map(m => m[1]).filter((m): m is string => !!m);
    const fileMentions = allMentions.filter(m => !m.startsWith('@/images/'));
    const fileReferences = fileMentions.map((mention) => {
      const path = mention.slice(1); // Remove the @ prefix
      const name = path.split('/').pop() || path;

      // Check if this is a file or a folder
      const file = availableFiles.find((f) => f.path === path);
      const isFolder = !file && availableFiles.some((f) => f.path.startsWith(path + '/'));

      if (isFolder) {
        // Helper to check if a file path should be ignored
        const shouldIgnoreFile = (filePath: string): boolean => {
          const pathParts = filePath.split('/');
          // Check if any part of the path matches ignore patterns
          for (const part of pathParts) {
            if (IGNORE_PATTERNS.includes(part)) {
              return true;
            }
          }
          // Check file extension
          const fileName = pathParts[pathParts.length - 1] || '';
          const ext = fileName.includes('.') ? `.${fileName.split('.').pop()?.toLowerCase()}` : '';
          if (ext && IGNORE_EXTENSIONS.includes(ext)) {
            return true;
          }
          return false;
        };

        // For folders, include all files within the folder (excluding ignored files)
        const folderFiles = availableFiles
          .filter((f) => f.path.startsWith(path + '/') && !shouldIgnoreFile(f.path))
          .map((f) => ({
            path: f.path,
            name: f.path.split('/').pop() || f.path,
            code: f.code,
          }));
        return {
          type: "data-folder-reference" as const,
          data: {
            path,
            name,
            files: folderFiles,
          },
        };
      }

      // For single files, include the code content
      return {
        type: "data-file-reference" as const,
        data: {
          path,
          name,
          code: file?.code || null,
        },
      };
    });

    // Build message parts
    const messageParts = [
      ...actionParts,
      ...visualSelections,
      ...fileReferences,
      ...assetReferences,
      ...attachments.map((attachment) => ({
        type: "data-file" as const,
        data: {
          url: attachment.url,
          name: attachment.name,
          contentType: attachment.contentType,
        },
      })),

      {
        type: "text" as const,
        text: input,
      },
    ];

    // Create message with visual selections as metadata
    const messageWithSelections: any = {
      role: "user",
      parts: messageParts,
    };


    sendMessage(messageWithSelections);

    setAttachments([]);
    clearElements();
    disableVisualInspector();
    setLocalStorageInput("");
    resetHeight();
    setInput("");

    if (width && width > 768) {
      textareaRef.current?.focus();
    }
  }, [
    input,
    setInput,
    attachments,
    sendMessage,
    setAttachments,
    clearElements,
    disableVisualInspector,
    setLocalStorageInput,
    width,
    chatId,
    resetHeight,
    selectedElements,
    selectedActions,
    messages.length,
    files,
    availableFiles,
    assets,
  ]);

  const uploadFile = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("projectId", chatId);

    try {
      const response = await fetcher("/files/upload", {
        method: "POST",
        body: formData,
      });

      if (response.data) {
        const { url, pathname, contentType } = response.data;

        return {
          url,
          name: pathname,
          contentType,
        };
      }
      toast.error(typeof response.cause === "string" ? response.cause : response.message);
    } catch (_error) {
      const error = _error as Error;
      const errorMessage =
        (typeof error?.cause === "string" ? error.cause : null) ||
        error?.message ||
        "Failed to upload file, please try again!";
      toast.error(errorMessage);
    }
  }, [chatId]);

  // const _modelResolver = useMemo(() => {
  //   return myProvider.languageModel(selectedModelId);
  // }, [selectedModelId]);

  const contextProps = useMemo(
    () => ({
      usage,
    }),
    [usage]
  );

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      setUploadQueue(files.map((file) => file.name));

      try {
        const uploadPromises = files.map((file) => uploadFile(file));
        const uploadedAttachments = await Promise.all(uploadPromises);
        const successfullyUploadedAttachments = uploadedAttachments.filter(
          (attachment) => attachment !== undefined
        );

        setAttachments((currentAttachments) => [
          ...currentAttachments,
          ...successfullyUploadedAttachments,
        ]);
      } catch (error) {
        console.error("Error uploading files!", error);
      } finally {
        setUploadQueue([]);
      }
    },
    [setAttachments, uploadFile]
  );

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files || []);
      await handleFiles(files);
    },
    [handleFiles]
  );

  const handleDragEnter = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    // Only set isDragging to false if we're leaving the container entirely
    const relatedTarget = event.relatedTarget as Node | null;
    if (!event.currentTarget.contains(relatedTarget)) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    async (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragging(false);

      if (status !== "ready") {
        toast.error("Please wait for the model to finish its response!");
        return;
      }

      const files = Array.from(event.dataTransfer.files);
      await handleFiles(files);
    },
    [handleFiles, status]
  );

  const handlePaste = useCallback(
    async (event: React.ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (const item of items) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) {
            files.push(file);
          }
        }
      }

      if (files.length > 0) {
        event.preventDefault();
        if (status !== "ready") {
          toast.error("Please wait for the model to finish its response!");
          return;
        }
        await handleFiles(files);
      }
    },
    [handleFiles, status]
  );

  return (
    <div
      className={cn("relative flex w-full flex-col gap-4", className)}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* {messages.length === 0 &&
        attachments.length === 0 &&
        uploadQueue.length === 0 && (
          <SuggestedActions
            chatId={chatId}
            selectedVisibilityType={selectedVisibilityType}
            sendMessage={sendMessage}
          />
        )} */}

      <input
        className="-top-4 -left-4 pointer-events-none fixed size-0.5 opacity-0"
        multiple
        onChange={handleFileChange}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />

      {isDragging && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 text-primary">
            <PaperclipIcon size={24} />
            <span className="text-sm font-medium">Drop files here</span>
          </div>
        </div>
      )}

      <PromptInput
        className="overflow-visible"
        onSubmit={(event) => {
          event.preventDefault();
          if (status === "submitted" || status === "streaming") {
            return;
          }
          submitForm();
        }}
      >
        <ActionsPalette
          open={showActions}
          searchTerm={actionSearchTerm}
          onSearchChange={setActionSearchTerm}
          onSelectAction={selectAction}
          onClose={() => setShowActions(false)}
          onCreateCustomAction={() => {
            setShowActions(false);
            setEditingAction(null);
            setShowCreateActionDialog(true);
          }}
        />

        {showFilePicker && (
          <div className="absolute bottom-full left-0 mb-2 w-full rounded-md border bg-background shadow-md animate-in fade-in slide-in-from-bottom-2 z-50">
            {/* Search Box */}
            <div className="flex items-center gap-2 p-2 border-b bg-muted/30">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">
                {fileSearchTerm || (
                  <span className="text-muted-foreground">
                    Type to search {activePickerTab === 'files' ? 'files' : 'assets'}...
                  </span>
                )}
              </span>
            </div>

            {/* Tab Header */}
            <div className="flex items-center gap-1 p-2 border-b bg-card">
              <Button
                type="button"
                variant={activePickerTab === 'files' ? "default" : "ghost"}
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setActivePickerTab('files');
                  setActiveFileIndex(0);
                  setActiveAssetIndex(0);
                }}
              >
                Files
              </Button>
              <Button
                type="button"
                variant={activePickerTab === 'assets' ? "default" : "ghost"}
                size="sm"
                className="h-7 text-xs gap-1.5"
                onClick={() => {
                  setActivePickerTab('assets');
                  setActiveAssetIndex(0);
                  setActiveFileIndex(0);
                }}
              >
                <ImageIcon className="h-3 w-3" />
                Assets
                {assets.length > 0 && (
                  <Badge
                    variant={activePickerTab === 'assets' ? "secondary" : "outline"}
                    className="h-4 px-1.5 text-[10px]"
                  >
                    {assets.length}
                  </Badge>
                )}
              </Button>
              <span className="ml-auto text-[10px] text-muted-foreground">
                Tab to switch
              </span>
            </div>

            {/* Content */}
            <div key={activePickerTab} className="flex flex-col p-2 pb-4 max-h-[300px] overflow-y-auto">
              {/* Files Tab Content */}
              {activePickerTab === 'files' && (
                filteredFilesAndFolders.length > 0 ? (
                  filteredFilesAndFolders.map((item, index) => (
                    <div
                      key={item.path}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm",
                        index === activeFileIndex && "bg-select-background text-primary"
                      )}
                      onClick={() => selectFileOrFolder(item)}
                    >
                      {item.isFolder ? (
                        <FolderIcon className="h-4 w-4 shrink-0 text-yellow-500" />
                      ) : (
                        getFileIcon(item.name)
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="truncate font-medium">
                          <HighlightMatch text={item.name} searchTerm={fileSearchTerm} />
                        </span>
                        <span className="text-xs text-muted-foreground truncate">
                          <HighlightMatch text={item.path} searchTerm={fileSearchTerm} />
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="px-2 py-3 text-sm text-muted-foreground text-center">
                    {fileSearchTerm ? "No files or folders found" : "Start typing to search files"}
                  </div>
                )
              )}

              {/* Assets Tab Content */}
              {activePickerTab === 'assets' && (
                filteredAssets.length > 0 ? (
                  filteredAssets.map((asset, index) => (
                    <div
                      key={`${asset.id}-${index}`}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-sm px-2 py-1.5",
                        index === activeAssetIndex && "bg-select-background text-primary"
                      )}
                      onClick={() => selectAsset(asset)}
                    >
                      {/* Thumbnail */}
                      <div className="h-10 w-10 shrink-0 rounded-md overflow-hidden bg-muted border border-border/50">
                        <img
                          src={asset.url}
                          alt={asset.filename}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      {/* Info */}
                      <div className="flex flex-col min-w-0">
                        <span className="truncate font-medium text-sm">
                          <HighlightMatch text={asset.filename} searchTerm={fileSearchTerm} />
                        </span>
                        <span className="text-xs text-emerald-600 dark:text-emerald-400 truncate">
                          /images/{asset.filename}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="px-2 py-6 text-sm text-muted-foreground text-center">
                    <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    {fileSearchTerm ? (
                      "No assets found"
                    ) : assets.length === 0 ? (
                      <div className="space-y-1">
                        <p>No assets uploaded</p>
                        <p className="text-xs">Upload images in the Assets panel</p>
                      </div>
                    ) : (
                      "Start typing to search assets"
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {(selectedActions.length > 0 ||
          selectedElements.length > 0 ||
          attachments.length > 0 ||
          uploadQueue.length > 0) && (
            <div
              className="flex flex-col overflow-x-auto overflow-y-visible mb-2"
              data-testid="attachments-preview"
            >
              <div className="flex flex-row items-center gap-1">
                {selectedActions.map((action) => (
                  <ActionChip
                    key={action.id}
                    action={action}
                    onRemove={() =>
                      setSelectedActions((prev) =>
                        prev.filter((a) => a.id !== action.id)
                      )
                    }
                  />
                ))}
                {selectedElements.map((element) => {
                  // Parse element ID to get file and component info
                  // Format: "app/page.tsx:8:16" or similar
                  const fileName = element.id.split(':')[0] || element.tag;

                  return (
                    <div
                      key={element.id}
                      className="flex items-center gap-1 rounded-md border bg-purple-500/10 border-purple-500/30 text-purple-600 dark:text-purple-400 px-1.5 py-[3px] text-xs"
                    >
                      <span className="font-mono">&lt;{element.tag}&gt;</span>
                      <span className="text-[10px] text-muted-foreground max-w-[120px] truncate">
                        {fileName}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeElement(element.id)}
                        className="h-4 w-4 p-0 text-muted-foreground hover:text-purple-600 dark:hover:text-purple-400"
                        type="button"
                      >
                        <X size={12} />
                      </Button>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-row items-end gap-2 overflow-x-auto overflow-y-visible pt-1.5">
                {attachments.map((attachment) => (
                  <PreviewAttachment
                    attachment={attachment}
                    key={attachment.url}
                    onRemove={() => {
                      setAttachments((currentAttachments) =>
                        currentAttachments.filter((a) => a.url !== attachment.url)
                      );
                      if (fileInputRef.current) {
                        fileInputRef.current.value = "";
                      }
                    }}
                  />
                ))}

                {uploadQueue.map((filename) => (
                  <PreviewAttachment
                    attachment={{
                      url: "",
                      name: filename,
                      contentType: "",
                    }}
                    isUploading={true}
                    key={filename}
                  />
                ))}
              </div>

            </div>
          )}
        <div className="flex flex-row items-start gap-1 sm:gap-2">
          <div className="relative grow">
            {/* Backdrop for highlighting @mentions - shows visible text with highlights */}
            <div
              className="absolute inset-0 pointer-events-none text-sm whitespace-pre-wrap break-words overflow-hidden"
              aria-hidden="true"
              style={{ minHeight: 44, maxHeight: 200 }}
            >
              <HighlightedText text={input || " "} />
            </div>
            {/* Textarea with transparent text - caret remains visible */}
            <PromptInputTextarea
              autoFocus
              className="relative grow resize-none border-0! border-none! bg-transparent p-0 text-sm outline-none ring-0 [-ms-overflow-style:none] [scrollbar-width:none] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&::-webkit-scrollbar]:hidden text-transparent caret-foreground selection:bg-blue-500/30"
              data-testid="multimodal-input"
              disableAutoResize={true}
              maxHeight={200}
              minHeight={44}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={dynamicPlaceholder}
              ref={textareaRef}
              rows={1}
              value={input}
              disabled={status === "submitted" || status === "streaming"}
            />
          </div>
          {/* <Context {...contextProps} /> */}
        </div>
        <PromptInputToolbar className="!border-top-0 border-t-0! p-0 shadow-none dark:border-0 dark:border-transparent!">
          <PromptInputTools className="gap-1.5">
            <AttachmentsButton
              fileInputRef={fileInputRef}
              status={status}
            />
            {showPlatformSelector && (
              <PlatformSelectorCompact
                onPlatformChange={onPlatformChange}
                selectedPlatformId={selectedPlatformId}
              />
            )}
          </PromptInputTools>

          {status === "submitted" || status === "streaming" ? (
            <StopButton setMessages={setMessages} stop={stop} />
          ) : (
            <PromptInputSubmit
              disabled={!input.trim() || uploadQueue.length > 0}
              status={status}
            />
          )}
        </PromptInputToolbar>
      </PromptInput>

      {/* Create/Edit Custom Action Dialog */}
      <CreateActionDialog
        open={showCreateActionDialog}
        onClose={() => {
          setShowCreateActionDialog(false);
          setEditingAction(null);
        }}
        onSave={async (action) => {
          // Action from CreateActionDialog always has type: "custom"
          const savedAction = await saveCustomAction(action as Omit<import("@/types/actions").CustomAction, "createdAt" | "updatedAt">);
          // Auto-select the newly created/updated action
          if (!selectedActions.some((a) => a.id === savedAction.id)) {
            setSelectedActions((prev) => [...prev, savedAction]);
          }
          return savedAction;
        }}
        editAction={editingAction}
      />
    </div>
  );
}

export const MultimodalInput = memo(
  PureMultimodalInput,
  (prevProps, nextProps) => {
    if (prevProps.input !== nextProps.input) {
      return false;
    }
    if (prevProps.status !== nextProps.status) {
      return false;
    }
    if (!equal(prevProps.attachments, nextProps.attachments)) {
      return false;
    }
    if (!equal(prevProps.selectedActions, nextProps.selectedActions)) {
      return false;
    }
    if (!equal(prevProps.availableFiles, nextProps.availableFiles)) {
      return false;
    }
    if (prevProps.selectedVisibilityType !== nextProps.selectedVisibilityType) {
      return false;
    }
    if (prevProps.selectedModelId !== nextProps.selectedModelId) {
      return false;
    }
    if (prevProps.selectedPlatformId !== nextProps.selectedPlatformId) {
      return false;
    }

    return true;
  }
);

function PureAttachmentsButton({
  fileInputRef,
  status,
}: {
  fileInputRef: React.MutableRefObject<HTMLInputElement | null>;
  status: UseChatHelpers<ChatMessage>["status"];
}) {
  return (
    <Button
      className="!p-1 !h-auto transition-colors !border-border !text-xs !gap-1 !bg-transparent !text-foreground hover:!bg-foreground/10"
      data-testid="attachments-button"
      disabled={status !== "ready"}
      onClick={(event) => {
        event.preventDefault();
        fileInputRef.current?.click();
      }}
      variant="outline"
    >
      <Link size={13} style={{ width: 13, height: 13 }} />
      Attach
    </Button>
  );
}

const AttachmentsButton = memo(PureAttachmentsButton);

function PureModelSelectorCompact({
  selectedModelId,
  onModelChange,
}: {
  selectedModelId: string;
  onModelChange?: (modelId: string) => void;
}) {
  const [optimisticModelId, setOptimisticModelId] = useState(selectedModelId);

  useEffect(() => {
    setOptimisticModelId(selectedModelId);
  }, [selectedModelId]);

  const selectedModel = chatModels.find(
    (model) => model.id === optimisticModelId
  );

  return (
    <PromptInputModelSelect
      onValueChange={(modelName) => {
        const model = chatModels.find((m) => m.name === modelName);
        if (model) {
          setOptimisticModelId(model.id);
          onModelChange?.(model.id);
          startTransition(() => {
            saveChatModelAsCookie(model.id);
          });
        }
      }}
      value={selectedModel?.name}
    >
      <Trigger
        className="!gap-1 cursor-pointer flex p-1 items-center gap-2 rounded-sm border border-border text-foreground shadow-none transition-colors hover:bg-foreground/10 focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
        type="button"
      >
        <CpuIcon size={13} />
        <span className="hidden font-medium text-xs sm:block">
          {selectedModel?.name}
        </span>
        <ChevronDownIcon size={13} />
      </Trigger>
      <PromptInputModelSelectContent className="min-w-[260px] p-0">
        <div className="flex flex-col gap-px">
          {chatModels.map((model) => (
            <SelectItem key={model.id} value={model.name}>
              <div className="truncate font-medium text-xs">{model.name}</div>
              <div className="mt-px truncate text-[10px] text-muted-foreground leading-tight">
                {model.description}
              </div>
            </SelectItem>
          ))}
        </div>
      </PromptInputModelSelectContent>
    </PromptInputModelSelect>
  );
}

const ModelSelectorCompact = memo(PureModelSelectorCompact);

function PurePlatformSelectorCompact({
  selectedPlatformId,
  onPlatformChange,
}: {
  selectedPlatformId?: string;
  onPlatformChange?: (platformId: string) => void;
}) {
  const [optimisticPlatformId, setOptimisticPlatformId] = useState(
    selectedPlatformId || PLATFORMS[0]?.id || "web"
  );

  useEffect(() => {
    if (selectedPlatformId) {
      setOptimisticPlatformId(selectedPlatformId);
    }
  }, [selectedPlatformId]);

  const selectedPlatform = PLATFORMS.find(
    (platform) => platform.id === optimisticPlatformId
  );

  return (
    <PromptInputModelSelect
      onValueChange={(platformName) => {
        const platform = PLATFORMS.find((p) => p.name === platformName);
        if (platform) {
          setOptimisticPlatformId(platform.id);
          onPlatformChange?.(platform.id);
        }
      }}
      value={selectedPlatform?.name}
    >
      <Trigger
        className="!gap-1 cursor-pointer flex p-1 items-center gap-2 rounded-sm border border-border text-foreground shadow-none transition-colors hover:bg-foreground/10 focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
        type="button"
      >
        <span className="hidden font-medium text-xs sm:block">
          {selectedPlatform?.name}
        </span>
        <ChevronDownIcon size={16} />
      </Trigger>
      <PromptInputModelSelectContent className="min-w-[200px] p-0">
        <div className="flex flex-col gap-px">
          {PLATFORMS.map((platform) => (
            <SelectItem key={platform.id} value={platform.name}>
              <div className="truncate font-medium text-xs">{platform.name}</div>
              {/* <div className="mt-px truncate text-[10px] text-muted-foreground leading-tight">
                {platform.description}
              </div> */}
            </SelectItem>
          ))}
        </div>
      </PromptInputModelSelectContent>
    </PromptInputModelSelect>
  );
}

const PlatformSelectorCompact = memo(PurePlatformSelectorCompact);

function PureStopButton({
  stop,
  setMessages,
}: {
  stop: () => void;
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
}) {
  const handleStop = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    // Call the stop function to abort the stream
    stop();

    // Force a re-render to update UI state
    setMessages((messages) => [...messages]);
  }, [stop, setMessages]);

  return (
    <Button
      className="size-7 rounded-full bg-foreground p-1 text-background transition-colors duration-200 hover:bg-foreground/90 cursor-pointer z-50 relative"
      data-testid="stop-button"
      onClick={handleStop}
      type="button"
      disabled={false}
      style={{ pointerEvents: 'auto' }}
    >
      <StopIcon size={14} />
    </Button>
  );
}

const StopButton = memo(PureStopButton);
