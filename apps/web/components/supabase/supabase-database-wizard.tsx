"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import {
    Database,
    Users,
    KeyRound,
    ExternalLink,
    Zap,
} from "lucide-react";
import { LogoSupabase } from "@/components/logo-supabase";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { disconnectSupabase } from "@/lib/api/supabase";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "../ui/badge";

interface SupabaseDatabaseWizardProps {
    projectRef: string;
}

interface MenuItem {
    label: string;
    href: string;
    icon: React.ReactNode;
}

/**
 * Supabase Database Wizard
 * Shows when user has connected their own Supabase project
 * Provides quick access to Supabase dashboard features
 */
export function SupabaseDatabaseWizard({ projectRef }: SupabaseDatabaseWizardProps) {
    const router = useRouter();
    const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);

    const menuItems: MenuItem[] = [
        {
            icon: <LogoSupabase size={16} />,
            label: projectRef,
            href: `https://supabase.com/dashboard/project/${projectRef}`
        },
        {
            icon: <Database size={16} />,
            label: "SQL Editor",
            href: `https://supabase.com/dashboard/project/${projectRef}/sql`,
        },
        {
            icon: <Users size={16} />,
            label: "Manage Users",
            href: `https://supabase.com/dashboard/project/${projectRef}/auth/users`,
        },
        {
            icon: <Zap size={16} />,
            label: "Edge Functions",
            href: `https://supabase.com/dashboard/project/${projectRef}/functions`,
        },
        {
            icon: <KeyRound size={16} />,
            label: "Manage Secrets",
            href: `https://supabase.com/dashboard/project/${projectRef}/functions/secrets`,
        },
    ];

    const handleOpenInSupabase = (path: string) => {
        window.open(path, "_blank");
    };

    const handleDisconnect = async () => {
        setDisconnecting(true);
        try {
            const response = await disconnectSupabase();

            if (response.success) {
                toast.success("Disconnected from Supabase successfully");
                router.refresh();
            } else {
                toast.error(response.error || "Failed to disconnect");
            }
        } catch (error) {
            toast.error("Failed to disconnect from Supabase");
            console.error(error);
        } finally {
            setDisconnecting(false);
            setShowDisconnectDialog(false);
        }
    };

    return (
        <div className="flex justify-center p-8 text-primary">
            <Card className="w-full max-w-md p-4 text-primary">
                <div className="space-y-6">
                    {/* Header */}
                    <div className="">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl  font-bold">Supabase</h2>
                            <Badge>
                                <div className="h-2 w-2 rounded-full bg-green-500" />
                                Connected
                            </Badge>
                        </div>
                        <p className="text-muted-foreground text-sm">Manage your Supabase project</p>
                    </div>

                    {/* Management Options */}
                    <div className="space-y-2">
                        {menuItems.map((item) => {
                            return (
                                <button
                                    key={item.label}
                                    onClick={() => handleOpenInSupabase(item.href)}
                                    className="w-full flex items-center justify-between px-3 py-1 rounded-lg border bg-card hover:bg-background cursor-pointer transition-colors group text-sm"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="size-4">{item.icon}</div>
                                        <span className="font-medium">{item.label}</span>
                                    </div>
                                    <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                                </button>
                            );
                        })}
                    </div>

                    {/* Action Buttons */}
                    {/* <div className="flex items-center gap-3 pt-4">
                        <Button
                            variant="outline"
                            onClick={() => setShowDisconnectDialog(true)}
                            className="flex-1"
                            disabled={disconnecting}
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Disconnect
                        </Button>
                        <Button
                            variant="outline"
                            onClick={handleManageOrganizations}
                            className="flex-1"
                        >
                            <Settings className="mr-2 h-4 w-4" />
                            Manage Organizations
                        </Button>
                    </div> */}

                    {/* Help Text */}
                    <div className="flex items-start gap-2 p-3 rounded-lg border bg-card text-sm text-muted-foreground">
                        <div className="mt-0.5">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                className="h-4 w-4"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
                                    clipRule="evenodd"
                                />
                            </svg>
                        </div>
                        <p>
                            Click any option above to open the Supabase dashboard in a new tab. You can
                            manage your database, users, functions, and more directly in Supabase.
                        </p>
                    </div>
                </div>
            </Card>

            {/* Disconnect Confirmation Dialog */}
            <AlertDialog open={showDisconnectDialog} onOpenChange={setShowDisconnectDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Disconnect from Supabase?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will disconnect your Supabase organization from your account. You can
                            reconnect at any time from the settings page.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={disconnecting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDisconnect}
                            disabled={disconnecting}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {disconnecting ? "Disconnecting..." : "Disconnect"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
