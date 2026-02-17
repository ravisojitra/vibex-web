"use client";

import { Palette } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

interface GetDesignSystemToolProps {
    isCompleted: boolean;
}

export const GetDesignSystemTool = ({
    isCompleted,
}: GetDesignSystemToolProps) => {

    return (
        <div className="cursor-pointer flex w-full items-center group min-w-0">
            <div className="flex gap-2 items-center font-medium shrink-0">
                {isCompleted ? <Palette size={14} /> : <Spinner className="size-[14px]" />}
                {isCompleted ? "Found design resorces" : "Finding design resources..."}
            </div>
        </div>
    );
};
