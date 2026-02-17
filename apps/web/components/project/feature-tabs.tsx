"use client";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Code,
    Eye,
    LineChart,
    FileJson,
    FolderOpen,
    type LucideIcon
} from "lucide-react";
import { PREVIEW_TABS } from "@/constants";
import { cn } from "@/lib/utils";

interface TabConfig {
    id: string;
    label: string;
    icon: LucideIcon;
}

const TAB_CONFIGS: TabConfig[] = [
    { id: PREVIEW_TABS.PREVIEW, label: "Preview", icon: Eye },
    { id: PREVIEW_TABS.CODE, label: "Code", icon: Code },
    { id: PREVIEW_TABS.DATABASE, label: "Database", icon: LineChart },
    { id: PREVIEW_TABS.INTEGRATION, label: "Integrations", icon: FileJson },
    { id: PREVIEW_TABS.ASSETS, label: "Assets", icon: FolderOpen },
];

export function FeatureTabs({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (tab: string) => void }) {
    return (
        <div className="flex items-center h-full px-2 overflow-x-auto no-scrollbar">
            <TabsList className="bg-muted/30 p-1 gap-1 h-auto rounded-lg border border-border/40 w-full sm:w-auto justify-start sm:justify-center">
                {TAB_CONFIGS.map(config => (
                    <TabsTrigger
                        key={config.id}
                        value={config.id}
                        className={cn(
                            "relative px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-all outline-none",
                            "flex items-center gap-2 select-none flex-1 sm:flex-none justify-center",
                            "data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",
                            "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                        )}
                        onClick={() => setActiveTab(config.id)}
                    >
                        <config.icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        <span className="hidden sm:inline">{config.label}</span>
                    </TabsTrigger>
                ))}
            </TabsList>
        </div>
    );
}
