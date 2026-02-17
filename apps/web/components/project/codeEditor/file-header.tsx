'use client';
import { Button } from "@/components/ui/button";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useProject } from "@/stores/project-store";

export function FileHeader({
    file,
    fileContent,
}: {
    file: { path: string; code?: string };
    fileContent?: string;
}) {
    const [copied, setCopied] = useState(false);
    const project = useProject();

    const handleCopy = async () => {
        const content = fileContent || file.code;
        if (content) {
            try {
                await navigator.clipboard.writeText(content);
                setCopied(true);
                toast.success("File content copied to clipboard");
                setTimeout(() => setCopied(false), 2000);
            } catch (error) {
                console.log(error)
                toast.error("Failed to copy to clipboard");
            }
        }
    };

    // Build GitHub URL if repository URL exists
    const getGitHubUrl = () => {
        const repoUrl = project?.gitRepositoryUrl
        if (!repoUrl || !file.path) return null;

        // Extract owner and repo from GitHub URL
        // Format: https://github.com/owner/repo or https://github.com/owner/repo.git
        const match = repoUrl.match(/github\.com[/:]([\w-]+)\/([\w-]+?)(?:\.git)?$/);
        if (!match) return null;

        const [, owner, repo] = match;
        const branch = project?.gitBranch || 'main';
        return `https://github.com/${owner}/${repo}/blob/${branch}/${file.path}`;
    };

    const githubUrl = getGitHubUrl();

    return (
        <div className="flex items-center justify-between h-9 px-3 border-b">
            <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs text-muted-foreground truncate">
                    {file.path}
                </span>
            </div>
            <div className="flex gap-2">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopy}
                    className="cursor-pointer h-5 w-5 p-0"
                    title="Copy file content"
                >
                    {copied ? (
                        <Check className="h-3 w-3" />
                    ) : (
                        <Copy className="h-3 w-3" />
                    )}
                </Button>
                {githubUrl && (
                    <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="h-5 w-5 p-0"
                        title="View on GitHub"
                    >
                        <a
                            href={githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <ExternalLink className="h-3 w-3" />
                        </a>
                    </Button>
                )}
            </div>
        </div>
    );
}
