"use client"

import { ReactNode, useState, useEffect, useCallback } from "react"
import { cn } from "@/lib/utils"
import useEmblaCarousel from "embla-carousel-react"
import Autoplay from "embla-carousel-autoplay"
import { ArrowLeft, ArrowRight, Sparkles, Palette } from "lucide-react"
import Image from "next/image"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface AuthLayoutProps {
    children: ReactNode
    title: string
    subtitle: string
}

interface ShowcaseItem {
    title: string
    image: string
    description?: string
    icon?: ReactNode
}

const showcases: ShowcaseItem[] = [
    {
        title: "Task Management",
        image: "/images/showcase/image.png"
    },
    {
        title: "Analytics Dashboard",
        image: "/images/showcase/image copy.png"
    },
    {
        title: "Timer App",
        image: "/images/showcase/image copy 2.png"
    },
    {
        title: "Mobile Design",
        image: "/images/showcase/image.png"
    },
    {
        title: "Dark Theme",
        image: "/images/showcase/image copy.png"
    }
]

const features: ShowcaseItem[] = [
    {
        title: "AI-Powered Generation",
        description: "Build full-stack applications with simple natural language prompts",
        image: "/images/showcase/image.png"
    },
    {
        title: "Real-time Preview",
        description: "See your changes instantly as you build and iterate on your ideas",
        image: "/images/showcase/image copy.png"
    },
    {
        title: "Production Ready",
        description: "Get clean, maintainable code that's ready to deploy to production",
        image: "/images/showcase/image copy 2.png"
    },
    {
        title: "Modern Stack",
        description: "Built with Next.js, Tailwind CSS, and other modern technologies",
        image: "/images/showcase/image copy.png"
    }
]

function AuthCarousel({ items, variant = "design" }: { items: ShowcaseItem[], variant?: "design" | "feature" }) {
    const [emblaRef, emblaApi] = useEmblaCarousel(
        {
            loop: true,
            align: "center",
            slidesToScroll: 1,
        },
        [Autoplay({ delay: 5000, stopOnInteraction: false })]
    )
    const [selectedIndex, setSelectedIndex] = useState(0)
    const [isHovered, setIsHovered] = useState(false)

    const onSelect = useCallback(() => {
        if (!emblaApi) return
        setSelectedIndex(emblaApi.selectedScrollSnap())
    }, [emblaApi])

    useEffect(() => {
        if (!emblaApi) return
        emblaApi.on("select", onSelect)
        emblaApi.on("reInit", onSelect)
        onSelect()
        return () => {
            emblaApi.off("select", onSelect)
            emblaApi.off("reInit", onSelect)
        }
    }, [emblaApi, onSelect])

    const scrollPrev = useCallback(() => {
        emblaApi?.scrollPrev()
    }, [emblaApi])

    const scrollNext = useCallback(() => {
        emblaApi?.scrollNext()
    }, [emblaApi])

    return (
        <div
            className="relative w-full h-full flex flex-col group"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Carousel Container */}
            <div className="flex-1 min-h-0">
                <div className="w-full h-full" ref={emblaRef}>
                    <div className="flex h-full items-center">
                        {items.map((item, index) => {
                            const isActive = index === selectedIndex

                            return (
                                <div
                                    key={index}
                                    className="flex-[0_0_80%] min-w-0 h-full flex items-center justify-center px-4"
                                >
                                    <div
                                        className={cn(
                                            "relative w-full transition-all duration-700 ease-out flex flex-col items-center",
                                            isActive
                                                ? "opacity-100 scale-100"
                                                : "opacity-30 scale-95",
                                            variant === "feature"
                                                ? isActive ? "h-auto" : "h-[50%]"
                                                : isActive ? "h-[75%]" : "h-[55%]"
                                        )}
                                    >
                                        <div className={cn(
                                            "relative w-full overflow-hidden rounded-xl shadow-2xl ring-1 ring-border/20 bg-muted/20",
                                            variant === "feature" ? "aspect-video flex-none w-full" : "flex-1 h-full"
                                        )}>
                                            <Image
                                                src={item.image}
                                                alt={item.title}
                                                fill
                                                className={cn(
                                                    "object-cover transition-transform duration-700",
                                                    isActive ? "scale-100" : "scale-110",
                                                    variant === "feature" ? "object-center" : "object-top"
                                                )}
                                                priority={index <= 2}
                                            />
                                        </div>

                                        {/* Feature Content Below */}
                                        {variant === "feature" && (
                                            <div className={cn(
                                                "w-full pt-6 text-center space-y-3 transition-all duration-500 delay-100",
                                                isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                                            )}>
                                                <div className="inline-flex items-center justify-center p-2 rounded-lg bg-primary/10 text-primary mb-1 ring-1 ring-primary/20">
                                                    <Sparkles className="w-4 h-4" />
                                                </div>
                                                <h3 className="text-xl font-bold tracking-tight text-foreground">
                                                    {item.title}
                                                </h3>
                                                <p className="text-sm text-muted-foreground max-w-[90%] mx-auto leading-relaxed line-clamp-2">
                                                    {item.description}
                                                </p>
                                            </div>
                                        )}

                                        {/* Design Content (Just Title) */}
                                        {variant === "design" && (
                                            <div className={cn(
                                                "text-center mt-6 transition-all duration-500",
                                                isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                                            )}>
                                                <h3 className="text-lg font-medium tracking-tight text-muted-foreground">
                                                    {item.title}
                                                </h3>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>

            {/* Navigation Dots (Footer) */}
            <div className="flex-none p-6 flex justify-center z-20">
                <div className="flex items-center gap-2 p-1.5 rounded-full bg-background/40 backdrop-blur-md border border-white/10 shadow-sm">
                    {items.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => emblaApi?.scrollTo(index)}
                            className={cn(
                                "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                                selectedIndex === index
                                    ? "w-6 bg-primary"
                                    : "w-1.5 bg-primary/20 hover:bg-primary/40"
                            )}
                            aria-label={`Go to slide ${index + 1}`}
                        />
                    ))}
                </div>
            </div>

            {/* Side Arrows (Absolute Center) */}
            <div className={cn(
                "absolute top-1/2 -translate-y-1/2 left-4 right-4 flex justify-between pointer-events-none transition-opacity duration-300 z-30",
                isHovered ? "opacity-100" : "opacity-0"
            )}>
                <button
                    onClick={scrollPrev}
                    className="w-10 h-10 rounded-full cursor-pointer pointer-events-auto bg-background/80 backdrop-blur-md border border-border/50 flex items-center justify-center text-foreground/80 hover:bg-primary hover:text-primary-foreground hover:scale-110 transition-all shadow-lg"
                    aria-label="Previous slide"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                    onClick={scrollNext}
                    className="w-10 h-10 rounded-full cursor-pointer pointer-events-auto bg-background/80 backdrop-blur-md border border-border/50 flex items-center justify-center text-foreground/80 hover:bg-primary hover:text-primary-foreground hover:scale-110 transition-all shadow-lg"
                    aria-label="Next slide"
                >
                    <ArrowRight className="w-5 h-5" />
                </button>
            </div>
        </div>
    )
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
    return (
        <div className="flex h-dvh w-full overflow-hidden bg-background font-sans">

            {/* Left Panel - Form Area */}
            <div className="flex w-full flex-col justify-center px-6 sm:px-8 lg:px-12 lg:w-[480px] lg:flex-none xl:w-[520px] z-20 relative bg-background">
                <div className="mx-auto w-full max-w-[380px] sm:max-w-[400px]">
                    <div className="mb-10">
                        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                            {title}
                        </h1>
                        <p className="mt-2 text-muted-foreground text-base">
                            {subtitle}
                        </p>
                    </div>
                    {children}
                </div>
            </div>

            {/* Right Panel - Tabbed Interface */}
            <div className="hidden lg:flex flex-1 relative p-4 xl:p-6 overflow-hidden items-center justify-center">
                {/* Main Window Frame */}
                <div className="w-full h-full max-h-[850px] max-w-[1200px] flex flex-col rounded-lg border border-border overflow-hidden bg-card shadow-2xl relative z-10 ring-1 ring-border/30">
                    <Tabs defaultValue="design" className="flex h-full w-full flex-col gap-0">
                        {/* Browser-like Header */}
                        <div className="flex items-center justify-between border-b border-border bg-muted px-2 py-1 min-h-[52px]">
                            {/* Centered Tabs */}
                            <TabsList className="bg-background/80 backdrop-blur-sm p-1 gap-1 h-auto rounded-md border border-border shadow-sm/50">
                                <TabsTrigger
                                    value="design"
                                    className="gap-2 px-5 py-1.5 !rounded-md text-xs font-medium data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none transition-all duration-300"
                                >
                                    <Palette className="w-3.5 h-3.5" />
                                    <span>Designs</span>
                                </TabsTrigger>
                                <TabsTrigger
                                    value="feature"
                                    className="gap-2 px-5 py-1.5 !rounded-md text-xs font-medium data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none transition-all duration-300"
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>Features</span>
                                </TabsTrigger>
                            </TabsList>

                            {/* Balance Spacer */}
                            <div className="w-20" />
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 relative bg-gradient-to-br from-card to-muted/10">
                            <TabsContent value="design" className="absolute inset-0 m-0 data-[state=active]:flex animate-in fade-in zoom-in-95 duration-300">
                                <AuthCarousel items={showcases} variant="design" />
                            </TabsContent>
                            <TabsContent value="feature" className="absolute inset-0 m-0 data-[state=active]:flex animate-in fade-in zoom-in-95 duration-300">
                                <AuthCarousel items={features} variant="feature" />
                            </TabsContent>
                        </div>
                    </Tabs>
                </div>
            </div>
        </div>
    )
}
