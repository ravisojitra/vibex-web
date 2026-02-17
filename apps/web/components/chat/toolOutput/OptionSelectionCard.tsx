import { RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { ReactNode } from "react";

interface BoilerplateOption {
    id: string;
    label: string;
    description: string;
    icon: ReactNode;
    features: string[];
    recommended?: boolean;
    isLastMessage?: boolean;
}

export const OptionSelectionCard = ({ option, isSelected, isLastMessage }: { option: BoilerplateOption, isSelected: boolean, isLastMessage?: boolean }) => {
    const Icon = option.icon;
    return (
        <label
            key={option.id}
            htmlFor={option.id}
            className={cn(
                "relative flex flex-col items-start justify-between gap-14 rounded-sm border p-4 cursor-pointer transition-all",
                isLastMessage && "hover:border-primary/50",
                isSelected
                    ? "border-primary"
                    : "border-border"
            )}
        >
            {/* Hidden Radio Input */}
            <RadioGroupItem
                value={option.id}
                id={option.id}
                className="sr-only"
            />

            {/* Header with Icon and Badge */}
            <div className="flex items-start justify-between w-full">
                {Icon}
                <div className="flex items-center gap-2">
                    {isSelected && (
                        <div className="flex items-center justify-center w-4 h-4 rounded-full bg-primary">
                            <Check className="w-3 h-3 text-primary-foreground" />
                        </div>
                    )}
                </div>
            </div>

            {/* Label */}
            <div className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                    {option.label}
                </h3>
            </div>
        </label>
    );
};