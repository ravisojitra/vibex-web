'use client';

import { useState, useCallback } from 'react';
import { useProjectStore } from '@/stores/project-store';
import { useAssets } from '@/hooks/use-assets';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Upload, Plus, Info, ImageIcon, Loader2 } from 'lucide-react';
import { AssetCard } from './asset-card';
import { DBProject } from '@/types/chat';
import { useDropzone } from 'react-dropzone';
import { uploadAsset } from '@/lib/api/assets';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function AssetsPanel({ chat }: { chat: DBProject }) {
    const { project } = useProjectStore();
    const { assets, isLoading, refetch } = useAssets(project?.id);
    const [isUploading, setIsUploading] = useState(false);

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        if (!project) return;
        const file = acceptedFiles[0];
        if (!file) return;

        // Validation
        const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/gif'];
        if (!ALLOWED_TYPES.includes(file.type)) {
            toast.error('Only PNG, JPEG, and GIF files are allowed');
            return;
        }
        if (file.size > 5 * 1024 * 1024) { // 5MB
            toast.error('File size must be less than 5MB');
            return;
        }

        setIsUploading(true);
        const toastId = toast.loading('Uploading asset...');

        try {
            const formData = new FormData();
            formData.append('file', file);

            const result = await uploadAsset(project.id, formData);

            if (result.success) {
                toast.success('Asset uploaded successfully', { id: toastId });
                refetch();
            } else {
                toast.error(result.error || 'Upload failed', { id: toastId });
            }
        } catch (err) {
            toast.error('Upload failed', { id: toastId });
        } finally {
            setIsUploading(false);
        }
    }, [project, refetch]);

    const { getRootProps, getInputProps, isDragActive, open: openFileDialog } = useDropzone({
        onDrop,
        accept: {
            'image/png': ['.png'],
            'image/jpeg': ['.jpg', '.jpeg'],
            'image/gif': ['.gif']
        },
        maxFiles: 1,
        multiple: false,
        noClick: true // We handle click on the specific button
    });

    if (!project) {
        return (
            <div className="flex items-center justify-center h-full text-muted-foreground">
                No project selected
            </div>
        );
    }

    return (
        <div
            {...getRootProps()}
            className={cn(
                "relative h-full overflow-hidden bg-background/50 transition-colors duration-200",
                isDragActive && "bg-primary/5"
            )}
        >
            <input {...getInputProps()} />

            {/* Drag Overlay */}
            {isDragActive && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm border-2 border-primary border-dashed m-4 rounded-xl">
                    <div className="flex flex-col items-center gap-4 animate-in fade-in zoom-in duration-200">
                        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
                            <Upload className="h-10 w-10 text-primary" />
                        </div>
                        <h3 className="text-2xl font-semibold text-primary">Drop to Upload</h3>
                        <p className="text-muted-foreground">Release your file to add it to assets</p>
                    </div>
                </div>
            )}

            <ScrollArea className="h-full w-full">
                <div className="p-8 space-y-8 max-w-7xl mx-auto">
                    {/* Header */}
                    <div className="flex flex-col gap-6">
                        <div className="space-y-1">
                            <h1 className="text-3xl font-bold tracking-tight">Project Assets</h1>
                            <p className="text-muted-foreground text-lg">
                                Manage visual assets for your project. Drag & drop anywhere to upload.
                            </p>
                        </div>

                        {/* Info Banner */}
                        <Alert className="bg-blue-50/50 border-blue-100 dark:bg-blue-900/10 dark:border-blue-800">
                            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            <AlertTitle className="text-blue-800 dark:text-blue-300 font-medium">Automatic Syncing</AlertTitle>
                            <AlertDescription className="text-blue-600/90 dark:text-blue-400/90 inline">
                                Assets are automatically synced to your project environment. Reference them in chat using <code className="bg-blue-100 dark:bg-blue-900/30 px-1 py-0.5 rounded text-xs font-mono">@filename</code> to ask the agent to use them.
                            </AlertDescription>
                        </Alert>
                    </div>

                    {/* Content */}
                    {isLoading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            {[1, 2, 3, 4, 5].map((i) => (
                                <Skeleton key={i} className="aspect-square rounded-xl" />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            {/* Upload Card */}
                            <button
                                onClick={openFileDialog}
                                disabled={isUploading}
                                className={cn(
                                    "group relative aspect-square flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-muted/50 transition-all duration-200 cursor-pointer",
                                    isUploading && "opacity-50 cursor-not-allowed"
                                )}
                            >
                                {isUploading ? (
                                    <Loader2 className="h-8 w-8 text-primary animate-spin" />
                                ) : (
                                    <>
                                        <div className="h-12 w-12 rounded-full bg-muted group-hover:bg-background group-hover:shadow-sm flex items-center justify-center transition-all duration-200">
                                            <Plus className="h-6 w-6 text-muted-foreground group-hover:text-primary" />
                                        </div>
                                        <div className="text-center px-4">
                                            <p className="font-medium text-sm group-hover:text-primary transition-colors">Upload New</p>
                                            <p className="text-xs text-muted-foreground mt-1">or drag & drop</p>
                                        </div>
                                    </>
                                )}
                            </button>

                            {/* Asset Cards */}
                            {assets.map((asset, index) => (
                                <AssetCard key={`${asset.id}-${index}`} asset={asset} onDelete={refetch} projectId={project.id} />
                            ))}
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
