import Link from "next/link";
import { XIcon, DiscordIcon, GitIcon } from "@/constants/icons";

const socialLinks = [
  { href: "#", icon: XIcon, label: "X (Twitter)" },
  { href: "#", icon: DiscordIcon, label: "Discord" },
  { href: "#", icon: GitIcon, label: "GitHub" },
];

export function SocialLinks() {
  return (
    <div className="flex items-center justify-center gap-3">
      {socialLinks.map(({ href, icon, label }) => {
        const Icon = icon as React.ElementType;
        return (
          <Link
            key={label}
            href={href}
            className="flex items-center justify-center w-11 h-11 rounded-full bg-background/10 hover:bg-background/20 backdrop-blur-sm transition-all duration-200"
            aria-label={label}
          >
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </Link>
        );
      })}
    </div>
  );
}
