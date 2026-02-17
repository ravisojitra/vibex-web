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
import { updateConnection } from '@/lib/api/connections';
import { IntegrationLogo } from './integration-logo';
import type { IntegrationDefinition } from '@vibex/types';

interface EditApiKeyDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    integration: IntegrationDefinition;
    connectionId: string;
    onSuccess: () => void;
}

export function EditApiKeyDialog({
    open,
    onOpenChange,
    integration,
    connectionId,
    onSuccess,
}: EditApiKeyDialogProps) {
    const [credentials, setCredentials] = useState<Record<string, string>>({});
    const [showValues, setShowValues] = useState<Record<string, boolean>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);

    const requirements = integration.requirements || [];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors([]);

        // Only validate fields that have values (allow partial updates)
        const validationErrors: string[] = [];
        const filledCredentials: Record<string, string> = {};

        for (const req of requirements) {
            const value = credentials[req.envKey];
            if (!value) continue; // Skip empty fields for partial update

            filledCredentials[req.envKey] = value;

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

        if (Object.keys(filledCredentials).length === 0) {
            setErrors(['Please enter at least one credential to update']);
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await updateConnection(connectionId, {
                credentials: filledCredentials,
            });

            if (response.success) {
                setCredentials({});
                onSuccess();
            } else {
                setErrors([response.error || 'Failed to update connection']);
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
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <div className="flex items-center gap-3">
                        <IntegrationLogo
                            integrationId={integration.id}
                            name={integration.name}
                            size="lg"
                        />
                        <div>
                            <DialogTitle>
                                Edit {integration.name} Credentials
                            </DialogTitle>
                            <DialogDescription>
                                Leave fields empty to keep existing values
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="space-y-4 py-4">
                        {requirements.map((req) => (
                            <div key={req.envKey} className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label
                                        htmlFor={`edit-${req.envKey}`}
                                        className="text-sm font-medium flex items-center gap-2"
                                    >
                                        <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                                        {req.name}
                                    </Label>
                                    {req.helpUrl && (
                                        <a
                                            href={req.helpUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
                                        >
                                            <HelpCircle className="h-3 w-3" />
                                            Where do I find this?
                                        </a>
                                    )}
                                </div>
                                <div className="relative">
                                    <Input
                                        id={`edit-${req.envKey}`}
                                        type={showValues[req.envKey] ? 'text' : 'password'}
                                        value={credentials[req.envKey] || ''}
                                        onChange={(e) =>
                                            setCredentials((prev) => ({
                                                ...prev,
                                                [req.envKey]: e.target.value,
                                            }))
                                        }
                                        placeholder="••••••••••••••••"
                                        className="pr-10"
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                                        onClick={() => toggleShowValue(req.envKey)}
                                    >
                                        {showValues[req.envKey] ? (
                                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                                        ) : (
                                            <Eye className="h-4 w-4 text-muted-foreground" />
                                        )}
                                    </Button>
                                </div>
                            </div>
                        ))}

                        {errors.length > 0 && (
                            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                                <div className="text-sm text-destructive space-y-1">
                                    {errors.map((error, idx) => (
                                        <p key={idx}>{error}</p>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleClose(false)}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Updating...
                                </>
                            ) : (
                                'Update Credentials'
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
