'use client';

import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface NewFileDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCreateFile: (filePath: string) => Promise<void>;
    basePath?: string;
}

export function NewFileDialog({
    open,
    onOpenChange,
    onCreateFile,
    basePath = '',
}: NewFileDialogProps) {
    const [fileName, setFileName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCreate = async () => {
        const trimmedName = fileName.trim();

        if (!trimmedName) {
            setError('File name is required');
            return;
        }

        // Basic validation for file name
        if (trimmedName.includes('//') || trimmedName.startsWith('/')) {
            setError('Invalid file path');
            return;
        }

        const fullPath = basePath ? `${basePath}/${trimmedName}` : trimmedName;

        setIsCreating(true);
        setError(null);

        try {
            await onCreateFile(fullPath);
            setFileName('');
            onOpenChange(false);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to create file');
        } finally {
            setIsCreating(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !isCreating) {
            handleCreate();
        }
    };

    const handleOpenChange = (newOpen: boolean) => {
        if (!newOpen) {
            setFileName('');
            setError(null);
        }
        onOpenChange(newOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-md text-primary">
                <DialogHeader>
                    <DialogTitle>Create New File</DialogTitle>
                    <DialogDescription>
                        {basePath
                            ? `Create a new file in "${basePath}"`
                            : 'Enter the file path (e.g., "components/Button.tsx")'}
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
                        {basePath && (
                            <p className="text-xs text-muted-foreground">
                                {basePath}/
                            </p>
                        )}
                        <Input
                            placeholder={basePath ? 'filename.tsx' : 'path/to/file.tsx'}
                            value={fileName}
                            onChange={(e) => {
                                setFileName(e.target.value);
                                setError(null);
                            }}
                            onKeyDown={handleKeyDown}
                            autoFocus
                        />
                        {error && (
                            <p className="text-xs text-destructive">{error}</p>
                        )}
                    </div>
                </div>
                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={() => handleOpenChange(false)}
                        disabled={isCreating}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleCreate}
                        disabled={isCreating || !fileName.trim()}
                    >
                        {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Create
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
