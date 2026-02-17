"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MultimodalInput } from "../chat/multimodal-input";
import type { Attachment, ChatMessage } from "@/types/chat";
import { generateUUID } from "@/lib/utils";
import { useChatVisibility } from "@/hooks/use-chat-visibility";
import { ChatSDKError } from "@/lib/errors";
import { toast } from "sonner";
import type { UseChatHelpers } from "@ai-sdk/react";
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
import { DEFAULT_CHAT_MODEL } from "@/constants/models";
import { createProject } from "@/lib/api/projects";
import { OverlayLoader } from "@/components/ui/overlay-loader";
import type { Action } from "@/types/actions";
import { DatabaseSelectionModal } from "@/components/supabase/database-selection-modal";
import { SupabaseConnectionWizard } from "@/components/supabase/supabase-connection-wizard";
import { AuthenticationSelectionModal } from "@/components/supabase/authentication-selection-modal";
import { createCloudSupabaseProject, initializeProject } from "@/lib/api/supabase";

interface ProjectData {
    id?: string;
    boilerplate?: string;
    needsAuth?: boolean;
    name?: string;
}

export function MainHomeChat({ initialChatModel }: { initialChatModel?: string }) {
    const projectId = generateUUID();
    const router = useRouter();
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [selectedActions, setSelectedActions] = useState<Action[]>([]);
    const [input, setInput] = useState<string>("");
    const [currentModelId, setCurrentModelId] = useState(initialChatModel || DEFAULT_CHAT_MODEL);
    const [currentPlatformId, setCurrentPlatformId] = useState<string>("web");
    const [showCreditCardAlert, setShowCreditCardAlert] = useState(false);
    const [status, setStatus] = useState<UseChatHelpers<ChatMessage>["status"]>('ready');
    const [loading, setLoading] = useState(false);
    const [loadingText, setLoadingText] = useState("Creating your project...");

    // Database selection flow states
    const [showDatabaseSelection, setShowDatabaseSelection] = useState(false);
    const [showSupabaseWizard, setShowSupabaseWizard] = useState(false);
    const [showAuthSelection, setShowAuthSelection] = useState(false);
    const [projectData, setProjectData] = useState<ProjectData | null>(null);

    const { visibilityType } = useChatVisibility({
        chatId: projectId,
        initialVisibilityType: "private",
    });


    const handleSendMessage: UseChatHelpers<ChatMessage>["sendMessage"] = async (message) => {
        if (!message) return;

        try {
            setStatus('submitted');
            setLoading(true);
            setLoadingText("Creating your project...");

            // Create the project first
            const project = await createProject({ projectId, visibilityType, platformId: currentPlatformId, message: message as ChatMessage });
            setStatus('ready');

            const boilerplate = project?.data?.boilerplate || 'ui-only';
            const needsAuth = project?.data?.needsAuth || false;
            const projectName = project?.data?.name || 'My Project';

            // Store the full message object in sessionStorage for secure transfer
            const messageKey = `pending_message_${projectId}`;
            sessionStorage.setItem(messageKey, JSON.stringify({ message, selectedActions: selectedActions, boilerplate: project?.data?.boilerplate }));

            // Store project data and message
            setProjectData({ boilerplate, needsAuth, name: projectName, id: projectId });

            // Check if full-stack (needs database selection)
            if (['web-full-stack', 'mobile-full-stack'].includes(boilerplate)) {
                setLoading(false);
                setShowDatabaseSelection(true);
            } else {
                await handleInitializeAndRedirect(false, false);
            }
        } catch (error) {
            setStatus('ready');
            setLoading(false);
            // Clean up sessionStorage on error
            sessionStorage.removeItem(`pending_message_${projectId}`);

            if (error instanceof ChatSDKError) {
                if (error.message?.includes("AI Gateway requires a valid credit card")) {
                    setShowCreditCardAlert(true);
                } else {
                    toast.error(typeof error === 'string' ? error : (error as any)?.cause || "Failed to create project");
                }
            } else {
                toast.error(typeof error === 'string' ? error : (error as any)?.cause || "Failed to create project");
            }
        }
    };

    const handleCloudDatabase = async () => {
        setShowDatabaseSelection(false);
        setLoading(true);
        setLoadingText("Setting up cloud database...");

        try {
            const response = await createCloudSupabaseProject(projectData?.id || '');

            if (response.success) {
                toast.success("Cloud database created successfully");
                // Check needsAuth after cloud database setup
                await handlePostDatabaseSetup();
            } else {
                toast.error(response.error || "Failed to create cloud database");
                setLoading(false);
            }
        } catch (error) {
            toast.error("Failed to create cloud database");
            console.error(error);
            setLoading(false);
        }
    };

    const handleUserSupabaseProject = () => {
        setShowDatabaseSelection(false);
        setShowSupabaseWizard(true);
    };

    const handleNoDatabase = async () => {
        setShowDatabaseSelection(false);
        // Treat as UI-only and initialize
        await handleInitializeAndRedirect(false, false);
    };

    const handleSupabaseConnected = async () => {
        setShowSupabaseWizard(false);
        // After connecting user's Supabase project, check needsAuth
        await handlePostDatabaseSetup();
    };

    const handlePostDatabaseSetup = async () => {
        // Check if needsAuth is false from classification
        if (projectData?.needsAuth === false) {
            setLoading(false);
            setShowAuthSelection(true);
        } else {
            // needsAuth is true, directly initialize with auth
            await handleInitializeAndRedirect(true, true);
        }
    };

    const handleAuthWithAuth = async () => {
        setShowAuthSelection(false);
        await handleInitializeAndRedirect(true, true);
    };

    const handleAuthWithoutAuth = async () => {
        setShowAuthSelection(false);
        await handleInitializeAndRedirect(false, true);
    };

    const handleInitializeAndRedirect = async (needsAuth: boolean, needsDatabase: boolean) => {
        setLoading(true);
        setLoadingText("Initializing your project...");

        try {
            const response = await initializeProject(projectData?.id || projectId, { needsAuth, needsDatabase });
            if (response.success) {
                // Navigate to chat page
                router.push(`/project/${projectData?.id || projectId}`);
            } else {
                toast.error(response.error || "Failed to initialize project");
                setLoading(false);
            }
        } catch (error) {
            toast.error("Failed to initialize project");
            console.error(error);
            setLoading(false);
        }
    };

    return (
        <>
            <OverlayLoader show={loading} text={loadingText} />

            {/* Show Database Selection, Supabase Wizard, Auth Selection, or MultimodalInput */}
            {showDatabaseSelection ? (
                <div className="py-8 px-8 bg-card rounded-lg">
                    <DatabaseSelectionModal
                        onSelectCloud={handleCloudDatabase}
                        onSelectUserProject={handleUserSupabaseProject}
                        onSelectNoDatabase={handleNoDatabase}
                    />
                </div>
            ) : showSupabaseWizard ? (
                <div className="py-8 px-8 bg-card rounded-lg">
                    <SupabaseConnectionWizard
                        projectId={projectData?.id || ''}
                        onComplete={handleSupabaseConnected}
                        onBack={() => {
                            setShowSupabaseWizard(false);
                            setShowDatabaseSelection(true);
                        }}
                    />
                </div>
            ) : showAuthSelection ? (
                <div className="py-8 px-8 bg-card rounded-lg">
                    <AuthenticationSelectionModal
                        onSelectWithAuth={handleAuthWithAuth}
                        onSelectWithoutAuth={handleAuthWithoutAuth}
                    // onBack={() => {
                    //     setShowAuthSelection(false);
                    //     setShowSupabaseWizard(true);
                    // }}
                    />
                </div >

            ) : (
                <MultimodalInput
                    attachments={attachments}
                    chatId={projectData?.id || ''}
                    input={input}
                    messages={[]}
                    onModelChange={setCurrentModelId}
                    onPlatformChange={setCurrentPlatformId}
                    selectedModelId={currentModelId}
                    selectedPlatformId={currentPlatformId}
                    selectedVisibilityType={visibilityType}
                    sendMessage={handleSendMessage}
                    setAttachments={setAttachments}
                    setInput={setInput}
                    setMessages={() => { }}
                    showPlatformSelector={true}
                    status={status}
                    stop={() => { }}
                    usage={undefined}
                    selectedActions={selectedActions}
                    setSelectedActions={setSelectedActions}
                    availableFiles={[]}
                    placeholder="Describe the idea you would like to build today..."
                />
            )}

            <AlertDialog
                onOpenChange={setShowCreditCardAlert}
                open={showCreditCardAlert}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Activate AI Gateway</AlertDialogTitle>
                        <AlertDialogDescription>
                            This application requires{" "}
                            {process.env.NODE_ENV === "production" ? "the owner" : "you"} to
                            activate Vercel AI Gateway.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                window.open(
                                    "https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%3Fmodal%3Dadd-credit-card",
                                    "_blank"
                                );
                                window.location.href = "/";
                            }}
                        >
                            Activate
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}