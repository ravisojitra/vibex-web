"use client";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheckIcon, ShieldOffIcon } from "lucide-react";

interface AuthenticationSelectionModalProps {
  onSelectWithAuth: () => void;
  onSelectWithoutAuth: () => void;
}

export function AuthenticationSelectionModal({
  onSelectWithAuth,
  onSelectWithoutAuth,
}: AuthenticationSelectionModalProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 rounded-lg">
      {/* Header with back button */}
      {/* <div className="w-full max-w-4xl">
        {onBack && (
          <Button
            variant="ghost"
            onClick={onBack}
          >
            <ArrowLeftIcon className="size-4" />
            Back
          </Button>
        )}
      </div> */}
      <div className="text-center space-y-1 max-w-xl">
        <h2 className="text-xl font-bold">Enable Authentication?</h2>
        <p className="text-sm text-muted-foreground">
          Do you want to add user authentication to your project?
        </p>
      </div>

      <div className="w-full max-w-4xl grid gap-4 sm:grid-cols-2">
        {/* With Authentication */}
        <Card
          className="cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border transition-all py-4 gap-0"
          onClick={onSelectWithAuth}
        >
          <CardHeader className="px-4 flex flex-col gap-14 items-start justify-between w-full">
            <ShieldCheckIcon className="size-6 text-[#3ECF8E]" />
            <div className="space-y-2 w-full">
              <CardTitle className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                  With Authentication
                </h3>
              </CardTitle>
              <CardDescription className="text-xs">
                Add user login, signup, and authentication features
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {/* Without Authentication */}
        <Card
          className="cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border transition-all py-4 gap-0"
          onClick={onSelectWithoutAuth}
        >
          <CardHeader className="px-4 flex flex-col gap-14 items-start justify-between w-full">
            <ShieldOffIcon className="size-6 text-[#8B8D98]" />
            <div className="space-y-2 w-full">
              <CardTitle className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                  Without Authentication
                </h3>
              </CardTitle>
              <CardDescription className="text-xs">
                Skip authentication for now
              </CardDescription>
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
