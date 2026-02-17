import {
    // Existing icons
    SquarePlus,
    FileInput,
    Square,
    Menu,
    UserPlus,
    Table,
    PanelTop,
    Wrench,
    Layout,
    Smartphone,
    Zap,
    AlertCircle,
    Gauge,
    Loader,
    Sparkles,
    Search,
    Accessibility,
    Palette,
    Type,
    Moon,
    MonitorSmartphone,
    LayoutGrid,
    Pencil,
    Image,
    Star,
    PanelBottom,
    Mail,
    CreditCard,
    Database,
    Plug,
    Rocket,
    Share2,
    BarChart,
    Clock,
    Hammer,
    FileText,
    // New icons for Design & UI
    Monitor,
    Brush,
    Inbox,
    AlertTriangle,
    // New icons for Accessibility
    Tag,
    Keyboard,
    Crosshair,
    Contrast,
    Volume2,
    // New icons for SEO
    FileCode,
    MapPin,
    Heading,
    Bot,
    Code,
    // New icons for Content
    Quote,
    HelpCircle,
    History,
    DollarSign,
    MousePointerClick,
    Scale,
    // New icons for i18n
    Globe,
    Languages,
    FlipHorizontal,
    Globe2,
    BookOpen,
    // New icons for Performance
    Package,
    // New icons for Deploy
    Settings,
    Bug,
    GitBranch,
    type LucideIcon,
} from "lucide-react";

// Map of icon names to Lucide components
const iconMap: Record<string, LucideIcon> = {
    // Original icons
    "layout-plus": SquarePlus,
    "file-input": FileInput,
    square: Square,
    menu: Menu,
    "user-plus": UserPlus,
    table: Table,
    "panel-top": PanelTop,
    wrench: Wrench,
    layout: Layout,
    smartphone: Smartphone,
    zap: Zap,
    "alert-circle": AlertCircle,
    gauge: Gauge,
    loader: Loader,
    sparkles: Sparkles,
    search: Search,
    accessibility: Accessibility,
    palette: Palette,
    type: Type,
    moon: Moon,
    "monitor-smartphone": MonitorSmartphone,
    "layout-grid": LayoutGrid,
    pencil: Pencil,
    image: Image,
    star: Star,
    "panel-bottom": PanelBottom,
    mail: Mail,
    "credit-card": CreditCard,
    database: Database,
    plug: Plug,
    rocket: Rocket,
    "share-2": Share2,
    "bar-chart": BarChart,
    clock: Clock,
    hammer: Hammer,
    "file-text": FileText,

    // Design & UI icons
    monitor: Monitor,
    brush: Brush,
    inbox: Inbox,
    "alert-triangle": AlertTriangle,

    // Accessibility icons
    tag: Tag,
    keyboard: Keyboard,
    crosshair: Crosshair,
    contrast: Contrast,
    "volume-2": Volume2,

    // SEO icons
    "file-code": FileCode,
    "map-pin": MapPin,
    heading: Heading,
    sitemap: LayoutGrid, // Using LayoutGrid as fallback (no sitemap in lucide)
    bot: Bot,
    code: Code,

    // Content icons
    quote: Quote,
    "help-circle": HelpCircle,
    history: History,
    "dollar-sign": DollarSign,
    "mouse-pointer-click": MousePointerClick,
    scale: Scale,

    // i18n icons
    globe: Globe,
    languages: Languages,
    "flip-horizontal": FlipHorizontal,
    "globe-2": Globe2,
    "book-open": BookOpen,

    // Performance icons
    package: Package,

    // Deploy icons
    settings: Settings,
    bug: Bug,
    "git-branch": GitBranch,
};

export function getIconByName(name: string): LucideIcon | null {
    return iconMap[name] || null;
}

// Category icons
export const categoryIcons: Record<string, LucideIcon> = {
    // Core categories
    recent: Clock,
    custom: Star,

    // Static categories
    design: Palette,
    accessibility: Accessibility,
    seo: Search,
    content: FileText,
    i18n: Globe,
    performance: Zap,
    deploy: Rocket,

    // Integration categories (for future use)
    database: Database,
    payments: CreditCard,
    email: Mail,
    ai: Bot,
    mobile: Smartphone,
    suggestions: Sparkles,
};

export function getCategoryIcon(category: string): LucideIcon {
    return categoryIcons[category] || Star;
}
