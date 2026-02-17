import { Header } from "@/components/header";
import { HeroSection } from "@/components/home/hero-section";
import { OrganizationManager } from "@/components/supabase/organization-manager";
import { authClient } from "@/lib/auth-client";
import { headers } from "next/headers";

export default async function SettingsPage() {
  const { data: session } = await authClient.getSession({
    fetchOptions: {
      headers: await headers(),
    },
  });
  return (
    <HeroSection>
      <Header user={session?.user} />

      <div className="flex-1 flex flex-col items-center justify-center bg-background m-10">
        <div className="flex flex-col items-center justify-center text-center px-2 gap-4">
          <h1 className="text-6xl lg:text-7xl font-bold leading-[95%]">
            Settings
          </h1>
          <p className="text-base sm:text-lg md:text-xl">
            Manage your Supabase organizations and integrations
          </p>
        </div>
        <OrganizationManager />
      </div>

    </HeroSection>
  );
}
