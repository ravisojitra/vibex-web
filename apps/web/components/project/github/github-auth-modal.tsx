"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { GitIcon } from "@/constants/icons";
import { GitHubPanel } from "./github-panel";
import { useParams } from "next/navigation";

interface GitHubAuthModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function GitHubAuthModal({ open, onOpenChange }: GitHubAuthModalProps) {
    const params = useParams();
    const projectId = params.id as string;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <GitIcon size={20} />
                        GitHub Integration
                    </DialogTitle>
                    <DialogDescription>
                        Connect your GitHub account to sync your project with GitHub repositories.
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4">
                    <GitHubPanel projectId={projectId} />
                </div>
            </DialogContent>
        </Dialog>
    );
}
