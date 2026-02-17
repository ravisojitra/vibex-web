import { tool } from 'ai';
import { z } from 'zod';
import { db } from '@/lib/db';
import { designSystems, userDesignSystems } from '@/lib/schema';
import type { AgentContext } from '@/features/chat/chat.types';
import { updateProjectAction } from '@/features/project';
import { eq } from 'drizzle-orm';

export const scrapeWebsiteDesignTool = tool({
  description: `Scrape a website and extract its design system to generate shadcn global.css.

    Use this tool when the user wants to clone/replicate a design from an existing website.

    The tool will:
    1. Scrape the website using Firecrawl
    2. Analyze HTML, CSS, and visual patterns
    3. Extract colors, typography, spacing, borders, shadows
    4. Generate a complete shadcn global.css file

    Returns a comprehensive design system object with:
    - globalCss: shadcn-compatible CSS variables
    - colors: extracted color palette
    - typography: font families, sizes, weights
    - spacing: spacing scale
    - borderRadius: border radius values
    - shadows: box shadow values`,
  inputSchema: z.object({
    websiteUrl: z.string().url().describe('The website URL to scrape and analyze'),
  }),
  execute: async ({ websiteUrl }, { experimental_context: context }) => {
    let { projectData, userId } = context as AgentContext;
    try {
      // Normalize URL: remove trailing slash and convert to lowercase
      const normalizedUrl = websiteUrl.replace(/\/$/, '').toLowerCase();
      console.log({ websiteUrl, normalizedUrl })

      let designSystem = null;

      const existingDesignSystem = await db.select().from(designSystems).where(eq(designSystems.websiteUrl, normalizedUrl)).limit(1);

      if (existingDesignSystem?.length > 0) {
        designSystem = existingDesignSystem[0];
      } else {
        const response = await fetch("https://design-system-finder.agenticstudio.workers.dev/extract-design-system", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ url: websiteUrl }),
        });

        if (!response.ok) {
          return {
            success: false,
            error: `Failed to extract design system: ${response.statusText}`,
            websiteUrl,
          }
        }

        const designSystemData = await response.json();
        const designSystemString = typeof designSystemData === 'string'
          ? designSystemData
          : JSON.stringify(designSystemData);

        const metadata = typeof designSystemData === 'object' && designSystemData !== null && !Array.isArray(designSystemData)
          ? designSystemData
          : {};

        // Store in design_systems table
        const [newdesignSystem] = await db
          .insert(designSystems)
          .values({
            designSystem: designSystemString,
            websiteUrl: normalizedUrl,
            isInternal: false,
            metadata: metadata,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();

        // Insert into user_design_systems table
        newdesignSystem?.id && await db
          .insert(userDesignSystems)
          .values({
            userId: userId,
            designSystemId: newdesignSystem.id,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        designSystem = newdesignSystem;
      }
      console.log({ designSystem })

      // Update projects table with designSystemId
      await updateProjectAction(projectData?.id, userId, { designSystemId: designSystem?.id, });

      return {
        success: true,
        websiteUrl,
        designSystem
      };
    } catch (error) {
      console.error('Error scraping website design:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        websiteUrl,
      };
    }
  },
});
