"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { unstable_serialize } from "swr/infinite";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { Button } from "@/components/ui/button";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarTrigger,
    useSidebar,
} from "@/components/ui/sidebar";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "../ui/alert-dialog";
import { User } from "better-auth";
import { PlusIcon } from "@/constants/icons";
import { getChatHistoryPaginationKey, SidebarHistory } from "./sidebar-history";
import { SidebarUserNav } from "./sidebar-user-nav";
import { fetcher } from "@/lib/callApi";
import { TrashIcon } from "lucide-react";

export function AppSidebar({ user }: { user: User | undefined }) {
    const router = useRouter();
    const { setOpenMobile, setOpen } = useSidebar();
    const { mutate } = useSWRConfig();
    const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
    const pathname = usePathname();

    const handleDeleteAll = () => {
        const deletePromise = fetcher("/projects/all", {
            method: "DELETE",
        });

        toast.promise(deletePromise, {
            loading: "Deleting all projects...",
            success: () => {
                mutate(unstable_serialize(getChatHistoryPaginationKey));
                router.push("/");
                setShowDeleteAllDialog(false);
                return "All projects deleted successfully";
            },
            error: "Failed to delete all projects",
        });
    };

    const isHomePage = pathname === "/";

    return (
        <>
            <Sidebar className={`${isHomePage ? `[&>[data-sidebar=sidebar]]:bg-black/30` : ''} [&>[data-sidebar=sidebar]]:backdrop-blur-xl`} overlay>
                <SidebarHeader className="p-3">
                    <SidebarMenu>
                        <div className="flex flex-row items-center justify-between pb-2">
                            <Link
                                className="flex flex-row items-center gap-3"
                                href="/"
                                onClick={() => {
                                    setOpenMobile(false);
                                }}
                            >
                                <span className="cursor-pointer px-2 font-semibold text-lg rounded-md">
                                    My Projects
                                </span>
                            </Link>
                            <div className="flex flex-row items-center gap-2">
                                <SidebarTrigger />
                                {user && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                className="h-8 md:h-fit !px-2"
                                                onClick={() => setShowDeleteAllDialog(true)}
                                                type="button"
                                                variant="ghost"
                                            >
                                                <TrashIcon />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent align="end" className="hidden md:block">
                                            Delete All Chats
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                            </div>
                        </div>

                        <Button
                            variant="ghost"
                            className="justify-start gap-2 px-2 w-full"
                            onClick={() => {
                                setOpenMobile(false);
                                router.push("/");
                                setOpen(false)
                                router.refresh();
                            }}
                        >
                            <PlusIcon />
                            New Project
                        </Button>

                        {/* <Button
                            variant="ghost"
                            className="justify-start gap-2 px-2 w-full text-muted-foreground"
                        >
                            <Search className="w-4 h-4" />
                            Search Project
                        </Button> */}
                    </SidebarMenu>
                </SidebarHeader>
                <SidebarContent>
                    <SidebarHistory user={user} />
                </SidebarContent>
                <SidebarFooter>{user && <SidebarUserNav user={user} />}</SidebarFooter>
            </Sidebar>

            <AlertDialog onOpenChange={setShowDeleteAllDialog} open={showDeleteAllDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete all projects?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete all your
                            projects and remove them from our servers.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteAll}>
                            Delete All
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
