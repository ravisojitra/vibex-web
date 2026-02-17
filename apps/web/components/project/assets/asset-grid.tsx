'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Copy, Trash2, ExternalLink } from 'lucide-react';
import { deleteAsset } from '@/lib/api/assets';
import { toast } from 'sonner';

interface Asset {
    id: string;
    filename: string;
    url: string;
    storagePath: string;
    createdAt: string;
}

interface AssetGridProps {
    assets: Asset[];
    onDelete: () => void;
    projectId: string;
}

export function AssetGrid({ assets, onDelete, projectId }: AssetGridProps) {
    const [deleteAssetId, setDeleteAssetId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleCopyPath = (filename: string) => {
        navigator.clipboard.writeText(`/images/${filename}`);
        toast.success('Path copied to clipboard');
    };

    const handleDelete = async () => {
        if (!deleteAssetId) return;

        setIsDeleting(true);
        try {
            const result = await deleteAsset(projectId, deleteAssetId);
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
            setDeleteAssetId(null);
        }
    };

    return (
        <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {assets.map((asset) => (
                    <div
                        key={asset.id}
                        className="group relative aspect-square rounded-lg overflow-hidden border border-border bg-muted hover:shadow-lg transition-shadow"
                    >
                        <img
                            src={asset.url}
                            alt={asset.filename}
                            className="w-full h-full object-cover"
                        />

                        {/* Overlay with actions */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <Button
                                size="icon"
                                variant="secondary"
                                onClick={() => handleCopyPath(asset.filename)}
                                title="Copy path"
                            >
                                <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                                size="icon"
                                variant="secondary"
                                onClick={() => window.open(asset.url, '_blank')}
                                title="Open in new tab"
                            >
                                <ExternalLink className="h-4 w-4" />
                            </Button>
                            <Button
                                size="icon"
                                variant="destructive"
                                onClick={() => setDeleteAssetId(asset.id)}
                                title="Delete"
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>

                        {/* Filename */}
                        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                            <p className="text-xs text-white truncate">{asset.filename}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={!!deleteAssetId} onOpenChange={(open) => !open && setDeleteAssetId(null)}>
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
