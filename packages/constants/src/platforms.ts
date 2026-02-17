export const PREVIEW_TABS = {
    PREVIEW: "preview",
    CODE: "code",
    DATABASE: "database",
    INTEGRATION: "integration",
    ASSETS: "assets",
} as const;

export type PreviewTab = (typeof PREVIEW_TABS)[keyof typeof PREVIEW_TABS];

export interface Platform {
    id: string;
    name: string;
    description: string;
}

export const PLATFORMS: Platform[] = [
    {
        id: "web",
        name: "Web",
        description: "Build web applications using Nextjs",
    },
    {
        id: "mobile",
        name: "Mobile",
        description: "Build mobile applications using React Native(Expo)",
    },
];
