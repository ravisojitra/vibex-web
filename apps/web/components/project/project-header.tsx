"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Share2,
    Zap
} from "lucide-react";
import { GitIcon } from "@/constants/icons";
import { GitHubAuthModal } from "./github/github-auth-modal";
import { useSidebar } from "../ui/sidebar";
import { VercelDeployButton } from "./vercel/vercel-deploy-button";
import { useRouter } from "next/navigation";

interface ProjectHeaderProps {
    projectId?: string;
    projectName?: string;
}

export function ProjectHeader({
    projectId,
    projectName = "Untitled Project",
}: ProjectHeaderProps) {
    const [isGitHubModalOpen, setIsGitHubModalOpen] = useState(false);
    const { toggleSidebar } = useSidebar();
    const router = useRouter();

    return (
        <div className="flex  w-full items-center justify-between p-2">
            {/* Left section - Project Logo & Name */}
            <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 cursor-pointer">
                    <div onClick={toggleSidebar} className="cursor-pointer flex h-6 w-6 items-center justify-center rounded bg-gradient-to-br from-purple-500 to-pink-500">
                        <span className="text-xs font-bold text-white">🌸</span>
                    </div>
                    {/* <ChevronRight className="h-4 w-4 text-muted-foreground hidden sm:block" /> */}
                </div>
                <p className="text-sm font-medium truncate max-w-[150px] sm:max-w-[200px] md:max-w-none">
                    {projectName}
                </p>
            </div>

            {/* Right section - Action buttons */}
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setIsGitHubModalOpen(true)}
                >
                    <GitIcon size={16} />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7 hidden sm:flex"
                >
                    <Share2 className="h-3 w-3" />
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs hidden md:flex"
                    onClick={() => {
                        router.push('/pricing');
                    }}
                >
                    <Zap className="h-2 w-2" />
                    Upgrade
                </Button>
                {projectId && (
                    <VercelDeployButton
                        projectId={projectId}
                        projectName={projectName}
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                    />
                )}
            </div>

            {/* GitHub Auth Modal */}
            <GitHubAuthModal
                open={isGitHubModalOpen}
                onOpenChange={setIsGitHubModalOpen}
            />
        </div>
    );
}

