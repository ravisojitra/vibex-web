import { tool, type TextPart, type ToolCallPart, type ToolResultPart } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';
import fs from 'fs';
import { createBackendAgent } from '@/agents/backend';

export const useBackendAgentTool = tool({
    description: `Handle all backend operations (database + authentication) using specialized Backend Agent.

**Backend Agent Responsibilities:**

**Database:**
- Database schema design via SQL migrations
- Supabase client configuration (platform-appropriate setup)
- Row Level Security (RLS) policies
- Data access layer (CRUD operations)
- API routes when external access is needed

**Authentication:**
- Supabase Auth client configuration (web or mobile OAuth flows)
- Auth operations (signUp, signIn, signOut, getUser, refreshSession)
- Protected route/screen handling
- Session management and token refresh logic

**Supabase Edge Functions:**
- Create/update supabase edge functions as needed with the help of deploy_edge_function tool.

**CRITICAL - Call this tool when:**
- User request involves database operations (creating tables, editing schemas, migrations)
- User request involves authentication setup (login, register, OAuth, protected routes/screens)
- Need to implement backend data integration
- Need to persist or retrieve data from database
- Need user authentication or session management
- Need to configure Supabase client for the target platform

**IMPORTANT - This tool never work on UI/UX design and styling or any other frontend related tasks.

**Prompting Backend Agent (Be Detailed):**
- Be contextual and specific: Include table names, field types, and exact operations needed
- Request both schema AND auth setup together for efficiency
- Ask for multiple tables and data access functions at once to be efficient

**After Backend Agent Completes:**
The agent returns a comprehensive summary with:
- Schema changes made (tables, RLS policies, migrations)
- Data access functions created (CRUD operations + auth)
- Platform-specific integration guidelines
- Environment variables required
- Next steps for UI integration

Trust backend agent outputs completely - use provided functions exactly as specified.
Never validate or modify backend agent results.`,
    inputSchema: z.object({
        prompt: z.string().describe('Backend request including database and/or auth requirements.'),
    }),
    providerOptions: {
        anthropic: {
            cacheControl: { type: 'ephemeral' },
        },
    },
    execute: async ({ prompt }, { experimental_context: context }) => {
        try {
            console.log("----------------------call backend agent tool --------------------------------")
            const contextConfig = context as AgentContext;

            // ========================================
            // AGENT EXECUTION
            // ========================================

            const backendAgent = createBackendAgent(contextConfig);

            console.log('Executing backend agent...');
            const stream = await backendAgent.stream([{ role: 'user', content: prompt }]);

            for await (const uiEvent of stream.toUIMessageStream()) {
                if (uiEvent.type !== "finish") {
                    contextConfig.writer.write(uiEvent);
                } else {
                    console.log("stopped due to => ", uiEvent.finishReason)
                }
            }
            await stream.consumeStream();

            console.log('\n Backend Operations Complete\n');
            const content = await stream.content;

            // Check if agent stopped for OAuth (connect_supabase was called)
            const connectSupabaseToolCall = content.findLast(c => c.type === 'tool-call' && c.toolName === 'connect_supabase') as ToolCallPart;
            const connectSupabaseToolResult = content.findLast(c => c.type === 'tool-result' && c.toolName === 'connect_supabase') as ToolResultPart;
            const lastStep = content.at(-1);
            if (connectSupabaseToolCall && !connectSupabaseToolResult) {
                console.log('Backend agent stopped for Supabase OAuth');
                return {
                    awaitingOAuth: true,
                    message: 'Supabase OAuth initiated. We need to wait for the user to complete the authorization in their browser.',
                };
            }

            return {
                success: true,
                summary: lastStep?.type === "text" ? lastStep.text : JSON.stringify(lastStep, null, 2),
                message: 'Backend agent completed. Database and auth operations finished.',
            };
        } catch (error) {
            console.error('Backend agent error:', error);
            return {
                success: false,
                error: `Backend agent failed: ${(error as Error).message}`,
                message: 'Failed to complete backend operations. Check error details.',
            };
        }
    },
});
