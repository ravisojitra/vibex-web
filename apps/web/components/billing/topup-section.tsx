"use client";

import { useState } from "react";
import { Coins, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { createTopupCheckout, type BillingAddress } from "@/lib/billing-api";
import { formatTokens } from "@/stores/billing-store";
import { toast } from "sonner";
import { BillingDetailsModal } from "./billing-detail-modal";

interface TopupSectionProps {
    className?: string;
    billingAddress?: BillingAddress;
    setBillingAddress: (billingAddress: BillingAddress) => void;
}

export function TopupSection({ className, billingAddress, setBillingAddress }: TopupSectionProps) {
    const [tokens, setTokens] = useState(100000);
    const [isLoading, setIsLoading] = useState(false);
    const [showBillingModal, setShowBillingModal] = useState(false);

    // Calculate price: 1000 tokens = $3
    const priceInCents = Math.ceil((tokens / 1000) * 300);
    const priceDisplay = (priceInCents / 100).toFixed(2);

    const handlePurchase = async () => {
        if (tokens < 1000) {
            toast.error("Minimum purchase is 1,000 tokens");
            return;
        }

        // Check if billing details are needed
        if (!billingAddress) {
            setShowBillingModal(true);
            return;
        }

        // Has billing details - proceed directly to checkout
        await proceedToCheckout();
    };

    const proceedToCheckout = async () => {
        setIsLoading(true);
        try {
            const response = await createTopupCheckout(tokens, billingAddress);
            window.location.href = response.checkoutUrl;
        } catch (error) {
            console.error("Checkout error:", error);
            toast.error("Failed to create checkout. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleBillingModalSuccess = (savedAddress: BillingAddress) => {
        setBillingAddress(savedAddress);
        setShowBillingModal(false);
    };

    const handleBillingModalClose = () => {
        setShowBillingModal(false);
    };

    const handleTopupCheckout = async (billingAddress: BillingAddress) => {
        const response = await createTopupCheckout(tokens, billingAddress);
        return { checkoutUrl: response.checkoutUrl };
    };

    const quickAmounts = [100000, 500000, 1000000, 5000000];

    return (
        <>
            <Card className={cn("", className)}>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Coins className="h-5 w-5 text-yellow-500" />
                        Need More Tokens?
                    </CardTitle>
                    <CardDescription>
                        Purchase additional tokens anytime. Tokens never expire and roll over between billing periods.
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Rate info */}
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 text-sm">
                        <Zap className="h-4 w-4 text-primary" />
                        <span>Rate: <strong>1,000 tokens = $3.00</strong></span>
                    </div>

                    {/* Quick select buttons */}
                    <div className="space-y-2">
                        <Label>Quick Select</Label>
                        <div className="flex flex-wrap gap-2">
                            {quickAmounts.map((amount) => (
                                <Button
                                    key={amount}
                                    variant={tokens === amount ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setTokens(amount)}
                                >
                                    {formatTokens(amount)}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {/* Custom amount */}
                    <div className="space-y-2">
                        <Label htmlFor="topup-tokens">Custom Amount</Label>
                        <div className="flex items-end gap-4">
                            <div className="flex-1">
                                <Input
                                    id="topup-tokens"
                                    type="number"
                                    min={1000}
                                    step={1000}
                                    value={tokens}
                                    onChange={(e) => setTokens(parseInt(e.target.value) || 0)}
                                />
                                <p className="text-xs text-muted-foreground mt-1">
                                    Minimum: 1,000 tokens
                                </p>
                            </div>

                            <div className="text-right pb-5">
                                <p className="text-sm text-muted-foreground">Total</p>
                                <p className="text-2xl font-bold">${priceDisplay}</p>
                            </div>

                            <Button
                                onClick={handlePurchase}
                                disabled={isLoading || tokens < 1000}
                                className="mb-5"
                            >
                                {isLoading ? "Processing..." : "Purchase"}
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Billing Details Modal for Top-up */}
            <BillingDetailsModal
                open={showBillingModal}
                onClose={handleBillingModalClose}
                existingAddress={billingAddress}
                onSuccess={handleBillingModalSuccess}
                customTitle="Billing Details"
                customDescription={`Enter your billing address to purchase ${formatTokens(tokens)} tokens.`}
                customCheckout={handleTopupCheckout}
            />
        </>
    );
}
