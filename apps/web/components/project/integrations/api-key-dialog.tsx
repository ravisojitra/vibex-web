'use client';

import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff, Loader2, KeyRound, HelpCircle } from 'lucide-react';
import { createConnection } from '@/lib/api/connections';
import { IntegrationLogo } from './integration-logo';
import type { IntegrationDefinition } from '@vibex/types';

interface ApiKeyDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    integration: IntegrationDefinition;
    projectId: string;
    onSuccess: () => void;
}

export function ApiKeyDialog({
    open,
    onOpenChange,
    integration,
    projectId,
    onSuccess,
}: ApiKeyDialogProps) {
    const [credentials, setCredentials] = useState<Record<string, string>>({});
    const [showValues, setShowValues] = useState<Record<string, boolean>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);

    const requirements = integration.requirements || [];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors([]);

        // Validate all required fields are filled
        const validationErrors: string[] = [];
        for (const req of requirements) {
            const value = credentials[req.envKey];
            if (!value) {
                validationErrors.push(`${req.name} is required`);
                continue;
            }

            // Check prefixes if specified
            if (req.validation?.prefixes) {
                const hasValidPrefix = req.validation.prefixes.some((p) =>
                    value.startsWith(p)
                );
                if (!hasValidPrefix) {
                    validationErrors.push(
                        `${req.name} must start with: ${req.validation.prefixes.join(' or ')}`
                    );
                }
            }

            // Check pattern if specified
            if (req.validation?.pattern) {
                const regex = new RegExp(req.validation.pattern);
                if (!regex.test(value)) {
                    validationErrors.push(`${req.name} has invalid format`);
                }
            }
        }

        if (validationErrors.length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await createConnection(projectId, {
                integrationId: integration.id,
                credentials,
            });

            if (response.success) {
                setCredentials({});
                onSuccess();
            } else {
                setErrors([response.error || 'Failed to create connection']);
            }
        } catch (error) {
            setErrors(['An unexpected error occurred']);
        } finally {
            setIsSubmitting(false);
        }
    };

    const toggleShowValue = (envKey: string) => {
        setShowValues((prev) => ({
            ...prev,
            [envKey]: !prev[envKey],
        }));
    };

    const handleClose = (open: boolean) => {
        if (!open) {
            setCredentials({});
            setShowValues({});
            setErrors([]);
        }
        onOpenChange(open);
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden border-none shadow-2xl">
                {/* Header with Gradient */}
                <div className="bg-gradient-to-b from-muted/50 to-background p-6 pb-2 text-center border-b border-border/50">
                    <div className="mx-auto mb-4 p-3 rounded-2xl bg-background shadow-sm ring-1 ring-border/50 w-fit">
                        <IntegrationLogo
                            integrationId={integration.id}
                            name={integration.name}
                            size="lg"
                            className="h-10 w-10"
                        />
                    </div>
                    <DialogTitle className="text-xl font-semibold mb-1">
                        Connect {integration.name}
                    </DialogTitle>
                    <DialogDescription className="text-muted-foreground/80">
                        Enter your credentials to enable this integration
                    </DialogDescription>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    <div className="space-y-4">
                        {requirements.map((req) => (
                            <div key={req.envKey} className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label
                                        htmlFor={req.envKey}
                                        className="text-sm font-medium flex items-center gap-2 text-foreground/90"
                                    >
                                        <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                                        {req.name}
                                    </Label>
                                    {req.helpUrl && (
                                        <a
                                            href={req.helpUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-primary/80 hover:text-primary flex items-center gap-1 transition-colors font-medium"
                                        >
                                            <HelpCircle className="h-3 w-3" />
                                            Find API Key
                                        </a>
                                    )}
                                </div>
                                <div className="relative group">
                                    <Input
                                        id={req.envKey}
                                        type={showValues[req.envKey] ? 'text' : 'password'}
                                        value={credentials[req.envKey] || ''}
                                        onChange={(e) =>
                                            setCredentials((prev) => ({
                                                ...prev,
                                                [req.envKey]: e.target.value,
                                            }))
                                        }
                                        placeholder={
                                            req.validation?.prefixes
                                                ? `Starts with ${req.validation.prefixes[0]}...`
                                                : `Enter your ${req.name}`
                                        }
                                        className="pr-10 h-10 bg-muted/30 border-border/50 focus:bg-background transition-all"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="absolute right-1 top-1 h-8 w-8 p-0 hover:bg-muted text-muted-foreground"
                                        onClick={() => toggleShowValue(req.envKey)}
                                    >
                                        {showValues[req.envKey] ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                            </div>
                        ))}

                        {errors.length > 0 && (
                            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 animate-in fade-in slide-in-from-top-2">
                                <div className="text-sm text-destructive font-medium space-y-1">
                                    {errors.map((error, idx) => (
                                        <p key={idx} className="flex items-center gap-2">
                                            <span className="h-1 w-1 rounded-full bg-destructive" />
                                            {error}
                                        </p>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="gap-3 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleClose(false)}
                            disabled={isSubmitting}
                            className="w-full sm:w-auto border-border/50 hover:bg-muted/50"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full sm:w-auto bg-primary hover:bg-primary/90 min-w-[120px]"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Connecting...
                                </>
                            ) : (
                                'Connect Integration'
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
