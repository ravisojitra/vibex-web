import { Header } from "@/components/header";
import { HeroSection } from "@/components/home/hero-section";
import { HeroHeading } from "@/components/home/hero-heading";
import { SocialLinks } from "@/components/home/social-links";
import { FooterLinks } from "@/components/home/footer-links";
import { cookies, headers } from "next/headers";
import { DEFAULT_CHAT_MODEL } from "@/constants/models";
import { authClient } from "@/lib/auth-client";
import { MainHomeChat } from "@/components/main/MainHomeChat";

export default async function Page() {
  const cookieStore = await cookies();
  const chatModelFromCookie = cookieStore.get("chat-model");

  const { data: session } = await authClient.getSession({
    fetchOptions: {
      headers: await headers(),
    },
  });

  return (
    <HeroSection>
      <Header user={session?.user} />

      <div className="flex-1 flex flex-col items-center justify-center gap-8 py-8 sm:py-12 md:py-16">
        <HeroHeading />
        <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 md:px-8">
          <MainHomeChat initialChatModel={!chatModelFromCookie ? DEFAULT_CHAT_MODEL : chatModelFromCookie.value} />
        </div>
      </div>

      <footer className="pb-6 sm:pb-8 md:pb-10 flex flex-col items-center justify-center gap-4 sm:gap-6">
        <SocialLinks />
        <FooterLinks />
      </footer>
    </HeroSection>
  );
}
