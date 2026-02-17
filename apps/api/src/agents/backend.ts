import { tools } from '@/tools';
import { hasToolCall, type ModelMessage } from 'ai';
import { backendModel } from '@/lib/models';
import { Agent } from './core/agent';
import type { AgentContext } from '@/features/chat/chat.types';
import getBackendAgentSystemPrompt from '@/prompts/backend';
import getMobileBackendAgentSystemPrompt from '@/prompts/backend.mobile';
import { repairToolCall } from '@/tools/repairs';

export type SupabaseConnectionState = 'not_connected' | 'connected_no_project' | 'configured';

function getSupabaseStateMessage(state: SupabaseConnectionState): string {
  if (state === 'not_connected') {
    return `<supabase_state>
SUPABASE NOT CONNECTED

The user needs to connect their Supabase account before any backend work can proceed.

**YOUR IMMEDIATE ACTION:**
1. Call the \`connect_supabase\` tool NOW
2. STOP immediately after - do NOT call any other tools
3. The execution will halt and wait for OAuth completion

Do not explain or ask questions - just call connect_supabase immediately.
</supabase_state>`;
  }

  if (state === 'connected_no_project') {
    return `<supabase_state>
SUPABASE ACCOUNT CONNECTED
NO PROJECT SELECTED

The OAuth connection is complete. Now we need to select or create a Supabase project.

**YOUR IMMEDIATE ACTION:**
1. Use \`request_fulfilled\` to return to orchestrator

Do NOT call connect_supabase - the account is already connected.
</supabase_state>`;
  }

  return `<supabase_state>
SUPABASE FULLY CONFIGURED

The Supabase connection and project are ready. You can now perform database and auth operations.

**BEFORE ANY BACKEND WORK:**
1. ALWAYS read supabase skills FIRST
2. This gives you the exact patterns for client setup, queries, auth, and server actions
3. Follow those patterns exactly
</supabase_state>`;
}

export function createBackendAgent(context: AgentContext): Agent {
  const projectBindings = context.projectBindings;

  // Determine Supabase connection state
  let supabaseConnectionState: SupabaseConnectionState = 'not_connected';
  if (projectBindings?.supabaseProjectRef) {
    supabaseConnectionState = 'configured';
  } else {
    supabaseConnectionState = 'connected_no_project';
  }

  const instructions = context.projectData.projectType === "mobile"
    ? getMobileBackendAgentSystemPrompt(supabaseConnectionState)
    : getBackendAgentSystemPrompt(supabaseConnectionState);

  return new Agent({
    name: 'Backend',
    model: backendModel,
    instructions,
    tools: {
      // File operations
      read_file: tools.read_file,
      create_file: tools.create_file,
      create_multiple_files: tools.create_multiple_files,
      edit_file: tools.edit_file,
      delete_file: tools.delete_file,
      bash: tools.bash,

      // Supabase tools
      connect_supabase: tools.connect_supabase,
      apply_migration: tools.apply_migration,
      get_database_schema: tools.get_database_schema,

      // request_fulfilled
      request_fulfilled: tools.request_fulfilled,
      deploy_edge_function: tools.deploy_edge_function,

      // Memory
      update_memory: tools.update_memory,
    },
    stopWhen: [
      hasToolCall('request_fulfilled'),
    ],
    temperature: 0.3,
    maxSteps: 50,
    experimental_context: context,
    prepareStep: (step) => {
      const { messages, model, stepNumber } = step;

      if (stepNumber === 0) {
        // First step: prepend Supabase state as user message
        const stateMessage = getSupabaseStateMessage(supabaseConnectionState);

        const contextMsg: ModelMessage = {
          role: 'user',
          content: `<agent_context>\n${stateMessage}\n</agent_context>\n\nNow proceed with the backend task.`,
        };

        const enrichedMessages = [...messages];
        const lastUserIndex = enrichedMessages.findLastIndex(m => m.role === 'user');
        if (lastUserIndex > 0) {
          enrichedMessages.splice(lastUserIndex, 0, contextMsg);
        } else {
          enrichedMessages.unshift(contextMsg);
        }

        return { messages: enrichedMessages, model };
      }

      return { messages, model };
    },
    onFinish: async (event) => {
      console.log("=".repeat(60));
      console.log("BACKEND AGENT FINISHED");
      console.log("Total usage (from onFinish):", event.totalUsage);
      console.log("=".repeat(60));
    },
    experimental_repairToolCall: repairToolCall,
  });
}
