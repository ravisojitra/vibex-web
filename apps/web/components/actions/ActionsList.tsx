"use client";

import { useState } from "react";
import type { Action } from "@/types/actions";
import type { ActionGroup } from "./hooks/useActions";
import { ActionItem } from "./ActionItem";
import { getCategoryIcon } from "./action-icons";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

interface ActionsListProps {
    groups: ActionGroup[];
    activeIndex: number;
    searchTerm?: string;
    highlightMatch?: (text: string, term: string) => React.ReactNode;
    onSelectAction: (action: Action) => void;
}

export function ActionsList({
    groups,
    activeIndex,
    searchTerm = "",
    highlightMatch,
    onSelectAction,
}: ActionsListProps) {
    // Default all categories to open
    const [openCategories, setOpenCategories] = useState<string[]>(
        groups.map((g) => g.category)
    );

    // Calculate global index for each action
    let globalIndex = 0;

    // When searching, show all categories expanded
    const effectiveOpenCategories = searchTerm
        ? groups.map((g) => g.category)
        : openCategories;

    return (
        <div className="flex-1 overflow-y-auto py-1">
            {groups.length > 0 ? (
                <Accordion
                    type="multiple"
                    value={effectiveOpenCategories}
                    onValueChange={setOpenCategories}
                    className="space-y-1"
                >
                    {groups.map((group) => {
                        const CategoryIcon = getCategoryIcon(group.category);

                        // Pre-calculate the indices for this group
                        const actionIndices = group.actions.map(() => globalIndex++);

                        return (
                            <AccordionItem
                                key={group.category}
                                value={group.category}
                                className="border-none"
                            >
                                <AccordionTrigger
                                    className={cn(
                                        "px-2 py-1 rounded-md hover:no-underline hover:bg-accent/30",
                                        "text-muted-foreground/80 hover:text-muted-foreground",
                                        "[&[data-state=open]]:text-muted-foreground"
                                    )}
                                >
                                    <div className="flex items-center gap-1.5">
                                        <CategoryIcon size={12} strokeWidth={1.5} />
                                        <span className="text-[11px] font-medium">
                                            {group.label}
                                        </span>
                                        <span className="text-[10px] text-muted-foreground/50 font-normal">
                                            {group.actions.length}
                                        </span>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="pb-0.5 pt-0.5">
                                    <div className="space-y-0">
                                        {group.actions.map((action, idx) => (
                                            <ActionItem
                                                key={action.id}
                                                action={action}
                                                isActive={actionIndices[idx] === activeIndex}
                                                searchTerm={searchTerm}
                                                highlightMatch={highlightMatch}
                                                onSelect={() => onSelectAction(action)}
                                            />
                                        ))}
                                    </div>
                                </AccordionContent>
                            </AccordionItem>
                        );
                    })}
                </Accordion>
            ) : (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <p className="text-sm">No actions found</p>
                    {searchTerm && (
                        <p className="text-xs mt-1">Try a different search term</p>
                    )}
                </div>
            )}
        </div>
    );
}
