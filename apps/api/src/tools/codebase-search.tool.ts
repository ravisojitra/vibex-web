import { tool } from 'ai';
import { z } from 'zod';

export const codebaseSearchTool = tool({
    description: `Semantic search that finds code by meaning, not exact text. Uses AI to understand your query 
and find the most relevant files in the codebase.

Use this tool when you need to:
- Explore unfamiliar codebases
- Ask "how / where / what" questions to understand behavior
- Find code by meaning rather than exact text
- Understand how features are implemented

DO NOT use this for:
- Exact text matches (use grep_search instead)
- Reading known files (use read_file)
- Simple symbol lookups (use grep_search)
- Finding files by name (use glob_search)`,
    inputSchema: z.object({
        query: z.string().describe(`A complete question about what you want to understand. Ask as if talking to a colleague:
  'How does X work?', 'What happens when Y?', 'Where is Z handled?'`),
    }),
    execute: async ({ query }) => {
        // TODO: Implement codebase search
        return { results: [] };
    },
});

