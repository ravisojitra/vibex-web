import { tool } from 'ai';
import { z } from 'zod';

export const generateVideoTool = tool({
    description: `Generate a short 5-second video clip (540p, non-looping) using Luma's Ray2 Flash model based on a textual prompt.`,
    inputSchema: z.object({
        prompt: z.string().describe('Descriptive prompt for the video content.'),
        aspect_ratio: z.string().default('16:9').describe('One of "16:9", "9:16", "4:3", "3:4", "21:9", "9:21". Defaults to "16:9".'),
    }),
    execute: async ({ prompt, aspect_ratio }) => {
        // TODO: Implement video generation
        return { url: '' };
    },
});

