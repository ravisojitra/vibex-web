"use client";

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ToolOutputCardProps {
    header?: ReactNode;
    children?: ReactNode;
    footer?: ReactNode;
    className?: string;
}

export const ToolOutputCard = ({
    header,
    footer,
    children,
    className,
}: ToolOutputCardProps) => {
    return (
        <div
            data-slot="card"
            className={cn(
                "bg-card text-foreground flex flex-col rounded-md border border-border w-[80%] py-2",
                className
            )}
        >
            {header && <div
                data-slot="card-header"
                className={cn(
                    "@container/card-header items-start  py-1 px-2 rounded-t-md gap-[10px]",
                    className,
                    !footer && !children ? "rounded-md" : ""
                )}
            >
                {header}
            </div>}
            {children && <div className="flex flex-col gap-[14px] p-4 pb-[20px]">
                {children}
            </div>}
            {footer && <div
                data-slot="card-footer"
                className={cn("flex items-center bg-card py-1.5 text-card-foreground px-4 rounded-b-md gap-[10px]", className)}
            >
                {footer}
            </div>}
        </div>
    );
};

