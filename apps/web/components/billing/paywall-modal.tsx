"use client";

import { useState } from "react";
import { Coins, Zap, ArrowRight } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTopupCheckout } from "@/lib/billing-api";
import { toast } from "sonner";
import Link from "next/link";

interface PaywallModalProps {
    open: boolean;
    onClose: () => void;
}

export function PaywallModal({ open, onClose }: PaywallModalProps) {
    const [tokens, setTokens] = useState(100000);
    const [isLoading, setIsLoading] = useState(false);

    // Calculate price: 1000 tokens = $3
    const priceInCents = Math.ceil((tokens / 1000) * 300);
    const priceDisplay = (priceInCents / 100).toFixed(2);

    const handleTopup = async () => {
        if (tokens < 1000) {
            toast.error("Minimum purchase is 1,000 tokens");
            return;
        }

        setIsLoading(true);
        try {
            const response = await createTopupCheckout(tokens);
            window.location.href = response.checkoutUrl;
        } catch (error) {
            console.error("Checkout error:", error);
            toast.error("Failed to create checkout. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const quickAmounts = [100000, 500000, 1000000, 5000000];

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Coins className="h-5 w-5 text-yellow-500" />
                        Out of Tokens
                    </DialogTitle>
                    <DialogDescription>
                        You've used all your available tokens. Purchase more to continue using the AI assistant.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Quick purchase section */}
                    <div className="space-y-3">
                        <Label>Quick Top-up</Label>
                        <div className="grid grid-cols-2 gap-2">
                            {quickAmounts.map((amount) => (
                                <Button
                                    key={amount}
                                    variant={tokens === amount ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setTokens(amount)}
                                    className="justify-between"
                                >
                                    <span>
                                        {amount >= 1000000
                                            ? `${amount / 1000000}M`
                                            : `${amount / 1000}K`}
                                    </span>
                                    <span className="text-xs opacity-70">
                                        ${(Math.ceil((amount / 1000) * 300) / 100).toFixed(0)}
                                    </span>
                                </Button>
                            ))}
                        </div>
                    </div>

                    {/* Custom amount section */}
                    <div className="space-y-3">
                        <Label htmlFor="custom-tokens">Custom Amount</Label>
                        <div className="flex items-center gap-3">
                            <Input
                                id="custom-tokens"
                                type="number"
                                min={1000}
                                step={1000}
                                value={tokens}
                                onChange={(e) => setTokens(parseInt(e.target.value) || 0)}
                                className="flex-1"
                            />
                            <div className="text-right min-w-[80px]">
                                <p className="text-2xl font-bold">${priceDisplay}</p>
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Rate: 1,000 tokens = $3.00 &middot; Minimum: 1,000 tokens
                        </p>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-3">
                        <Button
                            onClick={handleTopup}
                            disabled={isLoading || tokens < 1000}
                            className="w-full"
                        >
                            {isLoading ? (
                                "Processing..."
                            ) : (
                                <>
                                    <Zap className="h-4 w-4 mr-2" />
                                    Purchase {tokens.toLocaleString()} tokens
                                </>
                            )}
                        </Button>

                        <div className="flex items-center gap-2">
                            <div className="flex-1 border-t" />
                            <span className="text-xs text-muted-foreground">or</span>
                            <div className="flex-1 border-t" />
                        </div>

                        <Button variant="outline" asChild className="w-full">
                            <Link href="/pricing">
                                View Subscription Plans
                                <ArrowRight className="h-4 w-4 ml-2" />
                            </Link>
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
