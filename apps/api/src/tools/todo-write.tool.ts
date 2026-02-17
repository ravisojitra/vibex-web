import { tool } from 'ai';
import { z } from 'zod';

const TodoItemSchema = z.object({
    id: z.string(),
    content: z.string(),
    status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).default('pending'),
});

export const todoWriteTool = tool({
    description: `Create and manage a structured task list for the current coding session.
This helps track progress, organize tasks, and demonstrate thoroughness.
Args:
    todos: Array of TodoItem objects with 'id', 'content', and 'status' fields
          Status can be: 'pending', 'in_progress', 'completed', or 'cancelled'
    merge: If True, merge with existing todos. If False, replace all todos.`,
    inputSchema: z.object({
        todos: z.array(TodoItemSchema),
        merge: z.boolean().default(false),
    }),
    execute: async ({ todos, merge }) => {
        // TODO: Implement todo write
        return { success: true };
    },
});

