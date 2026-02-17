"use client";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, AlertCircle, Info, Loader2 } from "lucide-react";
import type { GitHubInstallation } from "@/types/github";

interface GitHubTransferSectionProps {
  installations: GitHubInstallation[];
  selectedOrganization: string | null;
  isLoadingInstallations: boolean;
  isTransferring: boolean;
  transferError: string | null;
  onSelectOrganization: (org: string) => void;
  onTransfer: () => void;
}

export function GitHubTransferSection({
  installations,
  selectedOrganization,
  isLoadingInstallations,
  isTransferring,
  transferError,
  onSelectOrganization,
  onTransfer,
}: GitHubTransferSectionProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <p className="text-sm">
          Push this project to your GitHub account. This will create a private
          repository and transfer all your code.
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">
          Select Account / Organization
        </label>
        {isLoadingInstallations ? (
          <div className="flex items-center justify-center h-10 rounded-md border border-input">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Select
            value={selectedOrganization || ""}
            onValueChange={onSelectOrganization}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose where to create repository..." />
            </SelectTrigger>
            <SelectContent>
              {installations.map((install) => (
                <SelectItem key={install.id} value={install.account.login}>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={install.account.avatarUrl} />
                      <AvatarFallback>
                        {install.account.login.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span>{install.account.login}</span>
                    <Badge variant="secondary" className="ml-auto">
                      {install.account.type}
                    </Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <Button
        onClick={onTransfer}
        disabled={!selectedOrganization || isTransferring}
        className="w-full"
        size="lg"
      >
        {isTransferring ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Pushing to GitHub...
          </>
        ) : (
          <>
            <Upload className="h-4 w-4" />
            Push to {selectedOrganization || "GitHub"}
          </>
        )}
      </Button>

      {isTransferring && (
        <p className="text-xs text-muted-foreground text-center">
          Creating repository and pushing your code...
        </p>
      )}

      <Alert className="border-[var(--github-info)] bg-[var(--github-info)]/10">
        <Info className="h-4 w-4 text-[var(--github-info)]" />
        <AlertDescription className="text-sm text-foreground">
          This will create a private repository in your selected account and transfer
          all code.
        </AlertDescription>
      </Alert>

      {transferError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{transferError}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
