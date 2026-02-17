import type { AgentContext } from '@/features/chat/chat.types';
import { models, prdModel } from '@/lib/models';
import getPrdPrompt from '@/prompts/prd';
import { streamText } from 'ai';
import { tool } from 'ai';
import { z } from 'zod';
export const generatePRDTool = tool({
  description: `Generate a comprehensive PRD (Product Requirements Document) in markdown format based on the user's requirements. 

Use this tool after requirements are clarified.
It should generate exactly in the format of the PRD template provided.`,
  inputSchema: z.object({
    basicRequirements: z.string().describe('The basic requirements of the app including which features user is looking for.'),
  }),
  execute: async ({ basicRequirements }, { experimental_context, messages }) => {
    const context = experimental_context as AgentContext;

    // Use unified PRD prompt with platform context
    const platform = context.projectData.projectType as "web" | "mobile";
    const isFullStack = context.projectData.boilerplate === "web-full-stack" ||
      context.projectData.boilerplate === "mobile-full-stack";
    const prdPrompt = getPrdPrompt(basicRequirements, platform, isFullStack);

    context.writer.write({
      type: "data-prd-tool-chunk",
      data: {
        delta: ""
      },
      transient: true
    });

    // Stage 1: Non-streaming internal reasoning/debate (hidden from user)
    // This generates the PRD with all internal reasoning, but we don't stream it
    const internalResult = await streamText({
      model: prdModel,
      temperature: 0.3,
      messages: [
        ...messages,
        {
          role: "user",
          content: prdPrompt,
        },
      ],
      onFinish: async ({ usage }) => {
        console.log("generate-prd tool finished -> gpt_oss", usage);
      },
    });

    // Accumulate all chunks into final PRD string
    let prdChunk = ""
    for await (const chunk of internalResult.textStream) {
      if (chunk) {
        prdChunk += chunk;
        context.writer.write({
          type: "data-prd-tool-chunk",
          data: {
            delta: prdChunk
          },
          transient: true
        });
      }
    }

    await internalResult.consumeStream();
    const prd = await internalResult.text;

    // PRD is returned in tool result, NOT stored in database
    // It will be extracted from messages when Coder needs it
    return {
      prd,
      message: "PRD generated successfully. Please review the PRD and confirm the PRD before moving to the next stage."
    };
  },
});
