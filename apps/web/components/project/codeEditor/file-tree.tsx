'use client';
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
    useCallback, useEffect, useMemo, useState, createContext,
    useContext,
} from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { FileIcon, FolderIcon, FolderOpenIcon, FilePlus, Search, X } from "lucide-react";
import { getFileIcon } from "./file-icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
} from "@/components/ui/context-menu";

interface TreeViewElement {
    id: string;
    name: string;
    isSelectable?: boolean;
    children?: TreeViewElement[];
}


interface TreeContextProps {
    selectedId: string | undefined;
    expandedItems: string[] | undefined;
    handleExpand: (id: string) => void;
    selectItem: (id: string) => void;
    setExpandedItems?: React.Dispatch<React.SetStateAction<string[] | undefined>>;
    indicator: boolean;
    openIcon?: React.ReactNode;
    closeIcon?: React.ReactNode;
    direction: "rtl" | "ltr";
}

const TreeContext = createContext<TreeContextProps | null>(null);
const useTree = () => {
    const context = useContext(TreeContext);
    if (!context) throw new Error("useTree must be used within a TreeProvider");
    return context;
};

// --- File Tree ---
function TreeIndicator({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                "absolute left-3.5 h-full w-px rounded-md bg-border py-3 transition-colors hover:bg-slate-300 rtl:right-1.5",
                className
            )}
            {...props}
        />
    );
}

function Folder({
    element,
    value,
    isSelectable = true,
    isSelect,
    children,
    className,
    onNewFile,
}: {
    element: string;
    value: string;
    isSelectable?: boolean;
    isSelect?: boolean;
    children: React.ReactNode;
    className?: string;
    onNewFile?: (basePath: string) => void;
}) {
    const {
        direction,
        handleExpand,
        expandedItems,
        indicator,
        openIcon,
        closeIcon,
    } = useTree();

    const folderTrigger = (
        <AccordionPrimitive.Trigger
            className={cn(
                "flex items-center gap-1 rounded-sm text-sm px-1 py-0.5 hover:bg-card cursor-pointer",
                isSelect && isSelectable && "bg-accent",
                !isSelectable && "opacity-50 cursor-not-allowed",
                className
            )}
            disabled={!isSelectable}
            onClick={() => handleExpand(value)}
        >
            {expandedItems?.includes(value)
                ? openIcon ?? <FolderOpenIcon className="h-3.5 w-3.5" />
                : closeIcon ?? <FolderIcon className="h-3.5 w-3.5" />}
            <span className="truncate">{element}</span>
        </AccordionPrimitive.Trigger>
    );

    return (
        <AccordionPrimitive.Item
            value={value}
            className="relative h-full overflow-hidden"
        >
            {onNewFile ? (
                <ContextMenu>
                    <ContextMenuTrigger asChild>
                        {folderTrigger}
                    </ContextMenuTrigger>
                    <ContextMenuContent>
                        <ContextMenuItem onClick={() => onNewFile(value)}>
                            <FilePlus className="h-4 w-4 mr-2" />
                            New File
                        </ContextMenuItem>
                    </ContextMenuContent>
                </ContextMenu>
            ) : (
                folderTrigger
            )}
            <AccordionPrimitive.Content className="overflow-hidden text-sm transition-all data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                <div className=" pt-0">
                    {indicator && <TreeIndicator />}
                    <AccordionPrimitive.Root
                        type="multiple"
                        className={cn(
                            "ml-5 flex flex-col gap-0.5",
                            direction === "rtl" && "mr-5"
                        )}
                        value={expandedItems}
                    >
                        {children}
                    </AccordionPrimitive.Root>
                </div>
            </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
    );
}

function File({
    value,
    isSelectable = true,
    isSelect,
    fileIcon,
    children,
    className,
    onClick,
    onNewFile,
}: {
    value: string;
    isSelectable?: boolean;
    isSelect?: boolean;
    fileIcon?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
    onNewFile?: (basePath: string) => void;
}) {
    const { selectedId, selectItem } = useTree();
    const isSelected = isSelect ?? selectedId === value;

    // Get parent folder path from file path
    const getParentFolder = (filePath: string): string => {
        const parts = filePath.split('/');
        if (parts.length <= 1) return ''; // File at root
        return parts.slice(0, -1).join('/');
    };

    const fileButton = (
        <button
            disabled={!isSelectable}
            className={cn(
                "flex w-fit items-center gap-1 rounded-md px-1 py-[2px] text-sm transition-colors cursor-pointer",
                isSelected && isSelectable && "dark:bg-input/30 bg-background dark:border border-input",
                !isSelectable
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:bg-card",
                className
            )}
            onClick={() => {
                selectItem(value);
                onClick?.();
            }}
        >
            {fileIcon ?? <FileIcon className="h-3 w-3" />}
            <span className="truncate">{children}</span>
        </button>
    );

    if (onNewFile) {
        return (
            <ContextMenu>
                <ContextMenuTrigger asChild>
                    {fileButton}
                </ContextMenuTrigger>
                <ContextMenuContent>
                    <ContextMenuItem onClick={() => onNewFile(getParentFolder(value))}>
                        <FilePlus className="h-4 w-4 mr-2" />
                        New File Here
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        );
    }

    return fileButton;
}

function Tree({
    initialSelectedId,
    initialExpandedItems,
    children,
    className,
    indicator = true,
    openIcon,
    closeIcon,
    dir = "ltr",
}: {
    elements?: TreeViewElement[];
    initialSelectedId?: string;
    initialExpandedItems?: string[];
    children: React.ReactNode;
    className?: string;
    indicator?: boolean;
    openIcon?: React.ReactNode;
    closeIcon?: React.ReactNode;
    dir?: "rtl" | "ltr";
}) {
    const [selectedId, setSelectedId] = useState<string | undefined>(
        initialSelectedId
    );
    const [expandedItems, setExpandedItems] = useState<string[] | undefined>(
        initialExpandedItems
    );

    const selectItem = useCallback((id: string) => setSelectedId(id), []);
    const handleExpand = useCallback((id: string) => {
        setExpandedItems((prev) => {
            if (prev?.includes(id)) return prev.filter((item) => item !== id);
            return [...(prev ?? []), id];
        });
    }, []);

    // Don't auto-expand on mount - respect initialExpandedItems
    useEffect(() => {
        if (initialExpandedItems !== undefined) {
            setExpandedItems(initialExpandedItems);
        }
    }, [initialExpandedItems]);
    return (
        <TreeContext.Provider
            value={{
                selectedId,
                expandedItems,
                handleExpand,
                selectItem,
                setExpandedItems,
                indicator,
                openIcon,
                closeIcon,
                direction: dir,
            }}
        >
            <div className={cn("size-full", className)}>
                <div className="relative h-full px-2">
                    <AccordionPrimitive.Root
                        type="multiple"
                        value={expandedItems}
                        className="flex flex-col gap-1"
                    >
                        {children}
                    </AccordionPrimitive.Root>
                </div>
            </div>
        </TreeContext.Provider>
    );
}
function TreeItem({
    item,
    selectedFile,
    onFileSelect,
    onNewFile,
}: {
    item: TreeViewElement;
    selectedFile?: string;
    onFileSelect: (file: string) => void;
    onNewFile?: (basePath: string) => void;
}) {
    if (item.children?.length) {
        return (
            <Folder
                key={item.id}
                element={item.name}
                value={item.id}
                className="truncate"
                onNewFile={onNewFile}
            >
                {item.children.map((child) => (
                    <TreeItem
                        key={child.id}
                        item={child}
                        selectedFile={selectedFile}
                        onFileSelect={onFileSelect}
                        onNewFile={onNewFile}
                    />
                ))}
            </Folder>
        );
    }
    return (
        <File
            key={item.id}
            value={item.id}
            onClick={() => onFileSelect(item.id)}
            isSelectable={true}
            isSelect={selectedFile === item.id}
            className="truncate whitespace-nowrap"
            fileIcon={getFileIcon(item.name)}
            onNewFile={onNewFile}
        >
            {item.name}
        </File>
    );
}



export function FileTree({
    selectedFile,
    onFileSelect,
    generatedFiles,
    onNewFile,
}: {
    selectedFile?: string;
    onFileSelect: (file: string) => void;
    generatedFiles: { path: string, code: string }[];
    onNewFile?: (basePath?: string) => void;
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [initialExpandedSet, setInitialExpandedSet] = useState(false);

    // Sort files: move '.' files to the end
    const sortedFiles = useMemo(() => {
        return [...generatedFiles].sort((a, b) => {
            const aStartsWithDot = a.path.split('/').some(part => part.startsWith('.'));
            const bStartsWithDot = b.path.split('/').some(part => part.startsWith('.'));

            if (aStartsWithDot && !bStartsWithDot) return 1;
            if (!aStartsWithDot && bStartsWithDot) return -1;
            return a.path.localeCompare(b.path);
        });
    }, [generatedFiles]);

    // Filter files based on search query
    const filteredFiles = useMemo(() => {
        if (!searchQuery) return sortedFiles;
        const query = searchQuery.toLowerCase();
        return sortedFiles.filter(file =>
            file.path.toLowerCase().includes(query)
        );
    }, [sortedFiles, searchQuery]);

    const tree = useMemo(() => {
        interface TreeNode {
            id: string;
            name: string;
            isSelectable: boolean;
            children?: Record<string, TreeNode>;
            path?: string;
            code?: string;
        }

        const root: Record<string, TreeNode> = {};
        for (const file of filteredFiles) {
            const parts = file.path?.split("/") ?? [];
            let current: Record<string, TreeNode> = root;
            for (let i = 0; i < parts.length; i++) {
                const part = parts[i];
                if (!current[part]) {
                    current[part] =
                        i === parts.length - 1
                            ? { ...file, id: file.path, name: part, isSelectable: true }
                            : {
                                id: parts.slice(0, i + 1).join("/"),
                                name: part,
                                children: {},
                                isSelectable: false,
                            };
                }
                current = current[part].children || current;
            }
        }

        // Sort function: folders first, then files, alphabetically within each group
        // Also hides folders that start with '.'
        const sortChildren = (obj: Record<string, TreeNode>): TreeViewElement[] => {
            const items = Object.entries(obj)
                .filter(([key, item]) => {
                    // Hide folders that start with '.'
                    if (item.children && key.startsWith('.')) return false;
                    return true;
                })
                .sort(([keyA, itemA], [keyB, itemB]) => {
                    const aIsFolder = !!itemA.children;
                    const bIsFolder = !!itemB.children;

                    // Folders first
                    if (aIsFolder && !bIsFolder) return -1;
                    if (!aIsFolder && bIsFolder) return 1;

                    // Within same type, sort alphabetically (case-insensitive)
                    return keyA.toLowerCase().localeCompare(keyB.toLowerCase());
                });

            return items.map(([, item]): TreeViewElement => {
                if (item.children) {
                    return {
                        id: item.id,
                        name: item.name,
                        isSelectable: item.isSelectable,
                        children: sortChildren(item.children)
                    };
                }
                return {
                    id: item.id,
                    name: item.name,
                    isSelectable: item.isSelectable
                };
            });
        };

        return sortChildren(root);
    }, [filteredFiles]);

    // Get parent folders of a file path
    const getParentFolders = useCallback((filePath: string): string[] => {
        const parts = filePath.split('/');
        const parents: string[] = [];
        for (let i = 1; i < parts.length; i++) {
            parents.push(parts.slice(0, i).join('/'));
        }
        return parents;
    }, []);

    // Expand items based on search or selected file
    const expandedItems = useMemo(() => {
        if (searchQuery) {
            // When searching, expand all folders that contain matching files
            const expandableItems: string[] = [];
            const traverse = (elements: TreeViewElement[]) => {
                elements.forEach((element) => {
                    if (element.children?.length) {
                        expandableItems.push(element.id);
                        traverse(element.children);
                    }
                });
            };
            traverse(tree);
            return expandableItems;
        }

        // If we have a selected file and haven't set initial expanded folders yet
        if (selectedFile && !initialExpandedSet) {
            setInitialExpandedSet(true);
            return getParentFolders(selectedFile);
        }

        // Default: only expand folders for selected file
        if (selectedFile) {
            return getParentFolders(selectedFile);
        }

        return []; // Default: all folders closed
    }, [tree, searchQuery, selectedFile, initialExpandedSet, getParentFolders]);

    return (
        <div className="w-full h-full border-r flex flex-col">
            {/* Search Bar */}
            <div className="p-1 border-b">
                <div className="flex items-center gap-1">
                    <div className="relative flex-1">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                        <Input
                            placeholder="Search files..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="h-7 pl-7 pr-7 text-xs !bg-none border-none focus-visible:ring-0"
                        />
                        {searchQuery && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSearchQuery("")}
                                className="absolute right-0 p-0 top-1/2 -translate-y-1/2 h-4 w-4 !p-0 text-sm"
                            >
                                <X className="h-1 w-1" />
                            </Button>
                        )}
                    </div>
                    {onNewFile && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onNewFile()}
                            className="h-7 w-7 p-0 shrink-0"
                            title="New File"
                        >
                            <FilePlus className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>

            {/* File Tree */}
            <ScrollArea className="flex-1 min-h-0">
                {tree.length === 0 ? (
                    <div className="flex items-center justify-center h-full p-4">
                        <p className="text-xs text-muted-foreground text-center">
                            {searchQuery ? "No files found" : "No files available"}
                        </p>
                    </div>
                ) : (
                    <div className="p-2">
                        <Tree
                            initialExpandedItems={expandedItems}
                            initialSelectedId={selectedFile}
                            indicator
                        >
                            {tree.map((item) => (
                                <TreeItem
                                    key={item.id}
                                    item={item}
                                    selectedFile={selectedFile}
                                    onFileSelect={onFileSelect}
                                    onNewFile={onNewFile}
                                />
                            ))}
                        </Tree>
                    </div>
                )}
            </ScrollArea>
        </div>
    );
}