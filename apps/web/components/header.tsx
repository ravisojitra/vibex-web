import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UserMenu } from "./chat/user-menu";
import { User } from "better-auth";
import { SidebarToggle } from "./sidebar/sidebar-toggle";

const navLinks = [
    { href: "/pricing", label: "Pricing" },
    { href: "#", label: "Docs" },
];

export async function Header({ user }: { user: User | undefined }) {
    return (
        <header className="sticky top-0 z-50 w-full bg-transparent">
            <div className="flex h-14 items-center justify-between px-5">
                <div className="flex grow-1 basis-60 items-center">
                    {user && user?.id ?
                        <SidebarToggle />
                        : <Link href="/" className="flex items-center ">
                            <span className="font-bold text-xl">Vibex</span>
                        </Link>
                    }
                </div>
                <nav className="h-full grow-1 shrink-0 justify-end hidden lg:flex">
                    <div className="flex flex-row justify-center items-center gap-10 h-full">
                        {navLinks.map(({ href, label }) => (
                            <Link
                                key={label}
                                href={href}
                                className="transition-colors hover:underline cursor-pointer"
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                </nav>
                {(!user || !user?.id) &&
                    // ? <div className="flex grow-1 basis-60 justify-end items-center gap-3">
                    //     <UserMenu user={user} />
                    // </div>
                    // : 
                    <div className="flex grow-1 basis-60 justify-end items-center gap-3">
                        <Link href="/signin"><Button variant="ghost" className="border border-primary">Sign in</Button></Link>
                        <Link href="/signup"><Button>Sign up</Button></Link>
                    </div>
                }
            </div>
        </header>
    );
}
