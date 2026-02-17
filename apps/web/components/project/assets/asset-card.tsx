'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Copy, Trash2 } from 'lucide-react';
import { deleteAsset } from '@/lib/api/assets';
import { toast } from 'sonner';

export interface Asset {
    id: string;
    filename: string;
    url: string;
    storagePath: string;
    createdAt: string;
}

interface AssetCardProps {
    asset: Asset;
    onDelete: () => void;
    projectId: string;
}

export function AssetCard({ asset, onDelete, projectId }: AssetCardProps) {
    const [isDeleting, setIsDeleting] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);

    const handleCopyPath = () => {
        navigator.clipboard.writeText(`/images/${asset.filename}`);
        toast.success('Path copied to clipboard');
    };

    const handleDelete = async () => {
        setIsDeleting(true);
        try {
            const result = await deleteAsset(projectId, asset.id);
            if (result.success) {
                toast.success('Asset deleted successfully');
                onDelete();
            } else {
                toast.error('Failed to delete asset');
            }
        } catch (err) {
            toast.error('Failed to delete asset');
        } finally {
            setIsDeleting(false);
            setShowDeleteDialog(false);
        }
    };

    return (
        <>
            <div
                className="group relative aspect-square rounded-xl overflow-hidden border border-border/40 bg-muted/20 hover:border-primary/50 hover:shadow-lg transition-all duration-300"
            >
                {/* Checkerboard or subtle pattern background for transparent/contain images */}
                <div className="absolute inset-0 bg-[url('https://transparenttextures.com/patterns/cubes.png')] opacity-[0.03] z-0" />

                <div className="absolute inset-0 z-10 p-2 flex items-center justify-center">
                    <img
                        src={asset.url}
                        alt={asset.filename}
                        className="max-w-full max-h-full object-contain filter drop-shadow-sm transition-transform duration-500 group-hover:scale-105"
                    />
                </div>

                {/* Overlay with actions */}
                <div className="absolute inset-0 z-20 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-[2px]">
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 rounded-full bg-background/95 hover:bg-background text-foreground shadow-sm hover:scale-110 transition-all duration-200"
                        onClick={handleCopyPath}
                        title="Copy path"
                    >
                        <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                        size="icon"
                        variant="destructive"
                        className="h-9 w-9 rounded-full shadow-sm hover:scale-110 transition-all duration-200 opacity-90 hover:opacity-100"
                        onClick={() => setShowDeleteDialog(true)}
                        title="Delete"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>

                {/* Filename */}
                <div className="absolute bottom-0 left-0 right-0 z-20 p-3 bg-gradient-to-t from-black/80 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <p className="text-xs text-white font-medium truncate text-center drop-shadow-md">{asset.filename}</p>
                </div>
            </div>

            <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Asset?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will remove the asset from both storage and the sandbox. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="bg-destructive hover:bg-destructive/90"
                        >
                            {isDeleting ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
