/**
 * Search Agent Creator
 *
 * Creates a lightweight agent optimized for fast, parallel codebase exploration.
 * Uses Qwen3 Coder model and existing tools (read_file, grep_search, list_dir, etc.)
 */

import { tools } from '@/tools';
import { hasToolCall } from 'ai';
import { searchModel } from '@/lib/models';
import { Agent } from './core/agent';
import type { AgentContext } from '@/features/chat/chat.types';
import { getSearchAgentPrompt } from '@/prompts/search';

export function createSearchAgent(context: AgentContext): Agent {
    const instructions = getSearchAgentPrompt();

    console.log('[Search] Creating search agent');

    return new Agent({
        name: 'Search',
        model: searchModel,
        instructions,
        tools: {
            // File exploration (reuse existing tools)
            read_file: tools.read_file,
            list_dir: tools.list_dir,
            grep_search: tools.grep_search,
            glob_search: tools.glob_search,
            bash: tools.bash,

            // Termination
            request_fulfilled: tools.request_fulfilled,
        },
        stopWhen: [
            hasToolCall('request_fulfilled'),
        ],
        temperature: 0.2,  // Low temperature for precise exploration
        maxSteps: 15,      // Bounded to prevent runaway searches
        experimental_context: context,
        onFinish: async (event) => {
            console.log('[Search] Finished. Usage:', event.totalUsage);
        },
    });
}
