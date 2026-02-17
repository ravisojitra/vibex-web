# AI SDK v6 Tool Calling

## Basic Tool Definition

```typescript
import { tool } from 'ai';
import { z } from 'zod';

const weatherTool = tool({
  description: 'Get the current weather for a location',
  inputSchema: z.object({
    location: z.string().describe('The city and country'),
    unit: z.enum(['celsius', 'fahrenheit']).optional().default('celsius'),
  }),
  execute: async ({ location, unit }) => {
    // Call weather API
    const weather = await fetchWeather(location);
    return {
      temperature: unit === 'celsius' ? weather.temp_c : weather.temp_f,
      condition: weather.condition,
      location,
    };
  },
});
```

## Multiple Tools with stopWhen

```typescript
// app/api/agent/route.ts
import { openai } from '@ai-sdk/openai';
import { streamText, tool, UIMessage, convertToModelMessages, stepCountIs } from 'ai';
import { z } from 'zod';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  const result = streamText({
    model: openai('gpt-4o'),
    messages: await convertToModelMessages(messages), // Note: async function
    tools: {
      getWeather: tool({
        description: 'Get current weather',
        inputSchema: z.object({ location: z.string() }),
        execute: async ({ location }) => {
          return { temp: 72, condition: 'sunny' };
        },
      }),

      searchDatabase: tool({
        description: 'Search the product database',
        inputSchema: z.object({
          query: z.string(),
          category: z.string().optional(),
        }),
        execute: async ({ query, category }) => {
          const products = await db.product.findMany({
            where: { name: { contains: query }, category },
          });
          return products;
        },
      }),

      createTask: tool({
        description: 'Create a new task',
        inputSchema: z.object({
          title: z.string(),
          description: z.string(),
          dueDate: z.string().optional(),
        }),
        execute: async ({ title, description, dueDate }) => {
          const task = await db.task.create({
            data: { title, description, dueDate: dueDate ? new Date(dueDate) : null },
          });
          return { id: task.id, message: 'Task created' };
        },
      }),
    },
    stopWhen: stepCountIs(5), // Maximum tool call iterations (replaces maxSteps)
  });

  return result.toUIMessageStreamResponse();
}
```

## Tool Choice Options

```typescript
const result = streamText({
  model: openai('gpt-4o'),
  messages: await convertToModelMessages(messages),
  tools: { ... },
  // Force the model to use a specific tool
  toolChoice: { type: 'tool', toolName: 'getWeather' },
  // Or let the model decide
  // toolChoice: 'auto',
  // Or force tool use (any tool)
  // toolChoice: 'required',
  // Or prevent tool use
  // toolChoice: 'none',
});
```

## Handling Tool Results on Client

```typescript
'use client';

import { useChat } from '@ai-sdk/react';

export function AgentChat() {
  const { messages, ... } = useChat({
    transport: new DefaultChatTransport({
      api: `/api/chat`
    }),
  });

  return (
    <div>
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) => {
            if (part.type === 'text') {
              return <p key={i}>{part.text}</p>;
            }
            if (part.type === 'tool-call') {
              return (
                <div key={i} className="text-sm text-gray-500">
                  <strong>Calling:</strong> {part.toolName}
                  <pre>{JSON.stringify(part.args, null, 2)}</pre>
                </div>
              );
            }
            if (part.type === 'tool-result') {
              return (
                <div key={i} className="text-sm text-green-600">
                  <strong>Result:</strong>
                  <pre>{JSON.stringify(part.result, null, 2)}</pre>
                </div>
              );
            }
            return null;
          })}
        </div>
      ))}
    </div>
  );
}
```

## Tool Approval (Human in the Loop)

AI SDK v6 introduces a tool approval system for controlling when tools are executed.

```typescript
// Server-side tool that requires approval (no execute function)
const deleteUserTool = tool({
  description: 'Delete a user account',
  inputSchema: z.object({
    userId: z.string(),
    reason: z.string(),
  }),
  // No execute function = requires approval
});

const transferFundsTool = tool({
  description: 'Transfer funds between accounts',
  inputSchema: z.object({
    fromAccount: z.string(),
    toAccount: z.string(),
    amount: z.number(),
  }),
  // No execute = needs human approval before execution
});
```

### Client-Side Approval Handling

```typescript
'use client';

import { useChat } from '@ai-sdk/react';

export function ApprovalChat() {
  const { messages, addToolResult } = useChat({
    transport: new DefaultChatTransport({
      api: `/api/agent`
    }),
  });

  // Find pending tool calls that need approval
  const pendingApprovals = messages
    .flatMap((m) => m.parts)
    .filter((part) => part.type === 'tool-call' && part.state === 'pending');

  if (pendingApprovals.length > 0) {
    const pending = pendingApprovals[0];
    return (
      <div className="p-4 border rounded bg-yellow-50">
        <h3>Approval Required</h3>
        <p>Tool: {pending.toolName}</p>
        <pre>{JSON.stringify(pending.args, null, 2)}</pre>
        <div className="flex gap-2 mt-4">
          <button
            onClick={() => addToolResult({
              toolCallId: pending.toolCallId,
              result: { approved: true, executedAt: new Date().toISOString() },
            })}
            className="px-4 py-2 bg-green-500 text-white rounded"
          >
            Approve
          </button>
          <button
            onClick={() => addToolResult({
              toolCallId: pending.toolCallId,
              result: { approved: false, reason: 'User denied' },
            })}
            className="px-4 py-2 bg-red-500 text-white rounded"
          >
            Deny
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {messages.map((m) => (
        <div key={m.id}>
          {m.parts.map((part, i) =>
            part.type === 'text' ? <p key={i}>{part.text}</p> : null
          )}
        </div>
      ))}
    </div>
  );
}
```

## Dynamic Tool Selection with prepareStep

```typescript
import { ToolLoopAgent, tool, stepCountIs } from 'ai';

const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'You are a helpful assistant.',
  tools: {
    search: tool({ ... }),
    analyze: tool({ ... }),
    execute: tool({ ... }),
  },
  prepareStep: ({ step, messages }) => {
    // Phase 1: Only allow search
    if (step < 3) {
      return {
        activeTools: ['search'],
        toolChoice: 'required',
      };
    }
    // Phase 2: Analyze results
    if (step < 6) {
      return {
        activeTools: ['search', 'analyze'],
        toolChoice: 'auto',
      };
    }
    // Phase 3: All tools available
    return {
      activeTools: ['search', 'analyze', 'execute'],
      toolChoice: 'auto',
    };
  },
  stopWhen: stepCountIs(10),
});
```

## Error Handling in Tools

```typescript
const riskyTool = tool({
  description: 'A tool that might fail',
  inputSchema: z.object({ input: z.string() }),
  execute: async ({ input }) => {
    try {
      const result = await riskyOperation(input);
      return { success: true, data: result };
    } catch (error) {
      // Return error info to the model so it can adapt
      return {
        success: false,
        error: error.message,
        suggestion: 'Try a different input',
      };
    }
  },
});
```

## Tools with External APIs

```typescript
const searchTool = tool({
  description: 'Search the web for current information',
  inputSchema: z.object({
    query: z.string().describe('The search query'),
    limit: z.number().optional().default(5),
  }),
  execute: async ({ query, limit }) => {
    const response = await fetch(`https://api.search.com/search?q=${encodeURIComponent(query)}&limit=${limit}`, {
      headers: { 'Authorization': `Bearer ${process.env.SEARCH_API_KEY}` },
    });

    if (!response.ok) {
      return { error: 'Search failed', status: response.status };
    }

    const data = await response.json();
    return {
      results: data.results.map((r: any) => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet,
      })),
    };
  },
});
```

## Tools with Database Operations

```typescript
import { db } from '@/lib/db';

const databaseTools = {
  findUsers: tool({
    description: 'Search for users by name or email',
    inputSchema: z.object({
      searchTerm: z.string(),
      limit: z.number().optional().default(10),
    }),
    execute: async ({ searchTerm, limit }) => {
      const users = await db.user.findMany({
        where: {
          OR: [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { email: { contains: searchTerm, mode: 'insensitive' } },
          ],
        },
        take: limit,
        select: { id: true, name: true, email: true, createdAt: true },
      });
      return { users, count: users.length };
    },
  }),

  createRecord: tool({
    description: 'Create a new record in the database',
    inputSchema: z.object({
      table: z.enum(['tasks', 'notes', 'reminders']),
      data: z.record(z.string(), z.any()),
    }),
    execute: async ({ table, data }) => {
      const record = await db[table].create({ data });
      return { id: record.id, created: true };
    },
  }),
};
```

## Combining Multiple Stop Conditions

```typescript
import { stepCountIs, hasToolCall } from 'ai';

const result = streamText({
  model: openai('gpt-4o'),
  messages: await convertToModelMessages(messages),
  tools: { ... },
  // Stop when ANY condition is met
  stopWhen: [
    stepCountIs(10),           // Max 10 steps
    hasToolCall('finalAnswer'), // Or when finalAnswer tool is called
  ],
});
```

## Custom Stop Conditions

```typescript
import { StopCondition } from 'ai';

// Stop when specific text appears in the response
const hasAnswer: StopCondition = ({ steps }) => {
  const lastStep = steps[steps.length - 1];
  if (lastStep?.text?.includes('ANSWER:')) {
    return { stop: true, reason: 'Found answer marker' };
  }
  return { stop: false };
};

// Stop based on token budget
const tokenBudget = (maxTokens: number): StopCondition => {
  let totalTokens = 0;
  return ({ steps }) => {
    totalTokens = steps.reduce((sum, step) => sum + (step.usage?.totalTokens || 0), 0);
    if (totalTokens >= maxTokens) {
      return { stop: true, reason: `Token budget exceeded: ${totalTokens}` };
    }
    return { stop: false };
  };
};

const result = streamText({
  model: openai('gpt-4o'),
  messages: await convertToModelMessages(messages),
  tools: { ... },
  stopWhen: [
    stepCountIs(20),
    hasAnswer,
    tokenBudget(10000),
  ],
});
```
