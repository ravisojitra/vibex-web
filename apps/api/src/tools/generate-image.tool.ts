import { tool } from 'ai';
import { z } from 'zod';

export const generateImageTool = tool({
    description: `Generate AI image(s) based on a prompt and return publicly accessible URL(s).
Can be used to generate images, svgs, graphics, etc... to be used in a website.

PARAMETERS
----------
prompt (str)
    A *vivid* textual description of the desired image. Focus on subject, style, lighting, atmosphere and level of
    realism.
negative_prompt (str, optional)
    Text describing elements to avoid in the generated image.
aspect_ratio (str, optional)
    Desired output ratio. Must be one of "1:1", "16:9", "9:16", "3:4", "4:3".

RETURNS
-------
str
    New-line separated list of HTTPS URLs pointing to the uploaded images in Supabase Storage. If an error occurs, the returned
    string will start with "Error:" followed by the details so the calling agent can react accordingly.

PROMPT CRAFTING GUIDELINES
---------------------------------------
- Should follow the website design guide and the reference images as closely as possible
- Use modifiers such as \`\`macro photograph\`\`, \`\`digital illustration\`\`, \`\`isometric 3d render\`\` when relevant.
- Include aspect ratio hints ("wide cinematic shot", "vertical poster", etc.) that align with *image_size*.
- Avoid vague adjectives ("nice", "good"). Prefer vivid language ("dramatic rim lighting", "foggy sunrise").`,
    inputSchema: z.object({
        prompt: z.string(),
        negative_prompt: z.string().default(''),
        aspect_ratio: z.string().default('1:1'),
    }),
    execute: async ({ prompt, negative_prompt, aspect_ratio }) => {
        // TODO: Implement image generation
        return { url: '' };
    },
});

