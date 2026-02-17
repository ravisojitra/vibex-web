import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';
import { design_vibes } from '@/lib/design-vibes';

export const getDesignSystemTool = tool({
    description: `Get a design system reference for creating UI components.

Call this tool when:
- You're about to build a new application and need a unique design system reference.
- The user hasn't specified their own design preferences (colors, theme, style, brand inspiration) or reference to a design system
- Never call this tool for any design clones like "build app like airbnb", "build netflix clone" etc

Do NOT call this tool when:
- User already specified design preferences (e.g., "dark theme", "like Notion", "Material Design", "minimalist", specific colors)
- User has provided a reference to a design system
- You're doing non-UI work (backend, config, etc.)
- You've already called this tool in this session`,
    inputSchema: z.object({}),
    execute: async (_, { messages, experimental_context }) => {

        const context = experimental_context as AgentContext;
        // const platform = context.projectData?.projectType === 'mobile' ? 'mobile' : 'web';

        // const categories = getAvailableCategories();
        // fs.writeFileSync('categories.json', JSON.stringify(categories, null, 2));
        // const design = selectDesignSystem({ platform });
        // if (!design) {
        //     return {
        //         design: null,
        //         message: "No matching design system found for this project type."
        //     };
        // }

        const platformDesigns = design_vibes[context.projectData?.projectType as keyof typeof design_vibes];
        const randomDesign = platformDesigns[Math.floor(Math.random() * platformDesigns.length)];

        return {
            // category: design.category,
            design_guideline_to_follow: randomDesign,
            // tokens: design.designYaml,
            message: "Follow this design system for visual consistency when creating UI components."
        };
    }
});
