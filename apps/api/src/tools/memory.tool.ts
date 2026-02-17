import { tool } from 'ai';
import { z } from 'zod';
import { MemoryService } from '@/lib/memory.service';
import type { AgentContext } from '@/features/chat/chat.types';

export const updateMemoryTool = tool({
    description: `Update working memory to persist critical context across interactions.

## WHEN TO USE
Call this tool when you encounter information that should persist:
- **architecture**: Tech stack choices, design decisions, framework configurations, structural patterns
- **preferences**: User's coding style, naming conventions, specific requirements they've stated
- **patterns**: Discovered code patterns, conventions used in codebase, reusable approaches
- **blockers**: Unresolved issues, known limitations, workarounds applied, bugs to track
- **lessons**: What worked, what failed, insights from past attempts (episodic memory)

## WHEN NOT TO USE
Do NOT store:
- Raw tool outputs (already processed)
- Temporary debugging info
- Information already visible in codebase
- Verbose explanations (distill to essentials)

## FORMAT GUIDELINES
- Keep entries compact (2-5 bullet points max)
- Use format: "- [topic]: [detail]"
- Each scope update REPLACES previous content
- Prioritize behavior-shaping information

Args:
  scope: Memory category
  content: Compact, high-signal content`,
    inputSchema: z.object({
        scope: z.enum(['architecture', 'preferences', 'patterns', 'blockers', 'lessons'])
            .describe('Memory category: architecture (decisions), preferences (user style), patterns (code conventions), blockers (issues), lessons (what worked/failed)'),
        content: z.string().describe('Compact memory content (replaces existing for this scope)'),
    }),
    execute: async ({ scope, content }, { experimental_context }) => {
        const context = experimental_context as AgentContext;
        await MemoryService.updateMemory(context.projectData.id, context.userId, scope, content);
        return { success: true, scope, message: `Memory updated for scope: ${scope}` };
    },
});
