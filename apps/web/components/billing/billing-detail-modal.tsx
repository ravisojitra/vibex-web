"use client";

import React from 'react';
import CS from "world-countries";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { CountryDropdown, type Country } from '@/components/ui/country-dropdown';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
    saveBillingDetails,
    createSubscriptionCheckout,
    type Plan,
    type BillingAddress,
} from '@/lib/billing-api';

const formSchema = z.object({
    street: z.string().min(5, "Street address must be at least 5 characters"),
    city: z.string().min(1, "City is required"),
    state: z.string().min(1, "State/Province is required"),
    country: z.string().min(2, "Please select a country"),
    zipcode: z.string().regex(/^\d{4,10}$/, "Postal code must be 4-10 digits"),
});

type FormValues = z.infer<typeof formSchema>;

interface BillingDetailsModalProps {
    open: boolean;
    onClose: () => void;
    selectedPlan?: Plan | null;
    existingAddress?: BillingAddress | null;
    onSuccess?: (billingAddress: BillingAddress) => void;
    // For custom checkout flows (e.g., topup)
    customTitle?: string;
    customDescription?: string;
    customCheckout?: (billingAddress: BillingAddress) => Promise<{ checkoutUrl: string }>;
}

const getCountriesMap = (): Country[] => {
    return CS.map((country) => ({
        alpha2: country.cca2,
        alpha3: country.cca3,
        name: country.name.common,
        countryCallingCodes: [],
        currencies: Object.keys(country.currencies || {}),
        ioc: country.cioc || '',
        languages: Object.keys(country.languages || {}),
        status: 'assigned'
    } as Country)).filter(country => country.name && country.alpha2);
};

export function BillingDetailsModal({
    open,
    onClose,
    selectedPlan,
    existingAddress,
    onSuccess,
    customTitle,
    customDescription,
    customCheckout,
}: BillingDetailsModalProps) {
    const countriesList = React.useMemo(() => getCountriesMap(), []);
    const [loading, setLoading] = React.useState(false);

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            street: existingAddress?.street || '',
            city: existingAddress?.city || '',
            state: existingAddress?.state || '',
            zipcode: existingAddress?.zipcode || '',
            country: existingAddress?.country || '',
        },
    });

    // Update form when existingAddress changes
    React.useEffect(() => {
        if (existingAddress) {
            form.reset({
                street: existingAddress.street,
                city: existingAddress.city,
                state: existingAddress.state,
                zipcode: existingAddress.zipcode,
                country: existingAddress.country,
            });
        }
    }, [existingAddress, form]);

    const handleSubmit = async (values: FormValues) => {
        // Either need a selected plan for subscription or a custom checkout function
        if (!selectedPlan && !customCheckout) return;

        try {
            setLoading(true);

            // Save billing details first
            const billingAddress: BillingAddress = {
                street: values.street,
                city: values.city,
                state: values.state,
                zipcode: values.zipcode,
                country: values.country,
            };

            await saveBillingDetails(billingAddress);

            // Use custom checkout if provided, otherwise use subscription checkout
            let response: { checkoutUrl: string };
            if (customCheckout) {
                response = await customCheckout(billingAddress);
            } else if (selectedPlan) {
                response = await createSubscriptionCheckout(selectedPlan.id, billingAddress);
            } else {
                throw new Error("No checkout method available");
            }

            if (response.checkoutUrl) {
                onSuccess?.(billingAddress);
                window.location.href = response.checkoutUrl;
            }
        } catch (error) {
            console.error('Billing details error:', error);
            toast.error("Failed to process. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Reset form when modal closes
    React.useEffect(() => {
        if (!open) {
            form.reset({
                street: existingAddress?.street || '',
                city: existingAddress?.city || '',
                state: existingAddress?.state || '',
                zipcode: existingAddress?.zipcode || '',
                country: existingAddress?.country || '',
            });
        }
    }, [open, form, existingAddress]);

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl font-semibold">
                        {customTitle || "Billing Details"}
                    </DialogTitle>
                    <DialogDescription>
                        {customDescription || `Enter your billing address to continue with ${selectedPlan?.name} subscription.`}
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="street"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Street Address</FormLabel>
                                    <FormControl>
                                        <Input placeholder="123 Main Street" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="city"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>City</FormLabel>
                                        <FormControl>
                                            <Input placeholder="City" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="state"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>State/Province</FormLabel>
                                        <FormControl>
                                            <Input placeholder="State" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="zipcode"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Postal Code</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={10}
                                                placeholder="12345"
                                                {...field}
                                                onChange={(e) => {
                                                    const value = e.target.value.replace(/\D/g, '');
                                                    field.onChange(value);
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="country"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Country</FormLabel>
                                        <FormControl>
                                            <CountryDropdown
                                                options={countriesList}
                                                onChange={(country) => field.onChange(country.alpha2)}
                                                defaultValue={field.value}
                                                placeholder="Select"
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="pt-4 flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={loading}>
                                {loading ? 'Processing...' : 'Continue to Payment'}
                            </Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
