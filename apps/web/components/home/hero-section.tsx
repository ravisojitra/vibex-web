import Image from "next/image";
import { ReactNode } from "react";

interface HeroSectionProps {
  children: ReactNode;
}

export function HeroSection({ children }: HeroSectionProps) {
  return (
    <div className="relative flex flex-col min-h-screen w-full overflow-hidden text-accent-foreground">
      {/* Optimized background image with priority loading */}
      <div className="absolute inset-0 -z-10">
        <Image
          src="/home-bg.webp"
          alt="Background gradient"
          fill
          priority
          quality={90}
          sizes="100vw"
          className="object-cover"
          placeholder="blur"
          blurDataURL="data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA="
        />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {children}
      </div>
    </div>
  );
}
