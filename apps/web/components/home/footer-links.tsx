import Link from "next/link";

const footerLinks = [
  { href: "#", label: "Privacy Policy" },
  { href: "#", label: "Terms of Service" },
];

export function FooterLinks() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6 text-xs sm:text-sm text-accent">
      {footerLinks.map(({ href, label }) => (
        <Link
          key={label}
          href={href}
          className="hover:text-accent-foreground transition-colors duration-200"
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
