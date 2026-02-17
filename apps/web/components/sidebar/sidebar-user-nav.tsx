"use client";

import { ChevronUp } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/components/ui/sidebar";
import { User } from "better-auth";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";

export function SidebarUserNav({ user }: { user: User }) {
    const router = useRouter();
    const { toggleSidebar } = useSidebar()

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            className="h-10 bg-background data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                            data-testid="user-nav-button"
                        >
                            <Image
                                alt={user.email ?? "User Avatar"}
                                className="rounded-full"
                                height={24}
                                src={`https://avatar.vercel.sh/${user.email}`}
                                width={24}
                            />
                            <span className="truncate" data-testid="user-email">
                                {user?.email}
                            </span>
                            <ChevronUp className="ml-auto" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-popper-anchor-width)"
                        data-testid="user-nav-menu"
                        side="right"
                    >
                        <DropdownMenuItem asChild data-testid="user-nav-item-auth">
                            <button
                                className="w-full cursor-pointer"
                                onClick={async () => {
                                    if (status === "loading") {
                                        toast.error("Checking authentication status, please try again!");
                                        return;
                                    }
                                    toggleSidebar()
                                    await authClient.signOut();
                                    router.push("/signin");
                                    router.refresh();
                                }}
                                type="button"
                            >
                                Sign out
                            </button>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
