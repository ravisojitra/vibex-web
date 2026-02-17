"use client";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CloudIcon, DatabaseIcon, XIcon } from "lucide-react";

interface DatabaseSelectionModalProps {
  onSelectCloud: () => void;
  onSelectUserProject: () => void;
  onSelectNoDatabase?: () => void;
}

export function DatabaseSelectionModal({
  onSelectCloud,
  onSelectUserProject,
  onSelectNoDatabase,
}: DatabaseSelectionModalProps) {
  const handleSelectCloud = () => {
    onSelectCloud();
  };

  const handleSelectUserProject = () => {
    onSelectUserProject();
  };

  const handleSelectNoDatabase = () => {
    onSelectNoDatabase?.();
  };
  return (
    <div className="flex flex-col items-center justify-center gap-6 rounded-lg text-primary">
      <div className="text-center space-y-1 max-w-xl">
        <h2 className="text-xl font-bold">Choose Database Setup</h2>
        <p className="text-sm text-muted-foreground">
          Select how you want to set up your database for this project
        </p>
      </div>

      <div className="w-full max-w-lg flex gap-4">
        {/* Cloud Database Option */}
        <Card
          className="w-full cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border cursor-pointer transition-all py-4 gap-0"
          onClick={handleSelectCloud}
        >
          <CardHeader className="px-4 flex flex-col gap-14 items-start justify-between w-full">
            <CloudIcon className="size-6 text-[#FF8073]" />

            <div className="space-y-2 w-full">
              <CardTitle className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                  Cloud Database
                </h3>
              </CardTitle>
              <CardDescription className="text-xs">
                We manage it for you
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {/* Connect Supabase Project Option */}
        <Card
          className="w-full cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border cursor-pointer transition-all py-4 gap-0"
          onClick={handleSelectUserProject}
        >
          <CardHeader className="px-4 flex flex-col gap-14 items-start justify-between w-full">
            <DatabaseIcon className="size-6 text-[#FFC889]" />
            <div className="space-y-2 w-full">
              <CardTitle className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                  Your Supabase
                </h3>
              </CardTitle>
              <CardDescription className="text-xs">
                Connect your project
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {/* No Database Option */}
        {onSelectNoDatabase && <Card
          className="w-full cursor-pointer relative flex flex-col items-start justify-between hover:border-primary/50 rounded-sm border cursor-pointer transition-all py-4 gap-0"
          onClick={handleSelectNoDatabase}
        >
          <CardHeader className="px-4 flex flex-col gap-14 items-start justify-between w-full">
            <XIcon className="size-6 text-[#BE8CFF]" />
            <div className="space-y-2 w-full">
              <CardTitle className="space-y-1 w-full">
                <h3 className="font-semibold text-base sm:text-md leading-[120%] text-primary">
                  No Database
                </h3>
              </CardTitle>
              <CardDescription className="text-xs">
                UI-only project
              </CardDescription>
            </div>
          </CardHeader>
        </Card>}
      </div>
    </div>
  );
}
