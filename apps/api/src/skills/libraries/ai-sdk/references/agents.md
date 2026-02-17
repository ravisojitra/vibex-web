# AI SDK v6 Agents

## Overview

Agents in AI SDK v6 are LLMs that use tools in a loop to accomplish tasks. The `ToolLoopAgent` class is the recommended way to build agents, providing:
- Automated loop orchestration
- Message management
- Execution control
- Type-safe configurations

## ToolLoopAgent Basics

```typescript
import { ToolLoopAgent, tool, stepCountIs } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

const myAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'You are a helpful assistant that can search and analyze data.',
  tools: {
    search: tool({
      description: 'Search for information',
      inputSchema: z.object({
        query: z.string(),
      }),
      execute: async ({ query }) => {
        return { results: [`Result for: ${query}`] };
      },
    }),
  },
  stopWhen: stepCountIs(20), // Default is 20 steps
});
```

## Using Agents

### Generate (One-time Response)

```typescript
const result = await myAgent.generate({
  prompt: 'Search for information about AI agents',
});

console.log(result.text);
console.log(result.steps); // All steps taken
console.log(result.usage); // Token usage
```

### Stream (Streaming Response)

```typescript
const stream = myAgent.stream({
  prompt: 'Tell me about the weather in San Francisco',
});

for await (const chunk of stream.textStream) {
  process.stdout.write(chunk);
}

// Or get the full result after streaming
const result = await stream;
console.log(result.text);
```

### In API Routes

```typescript
// app/api/agent/route.ts
import { createAgentUIStreamResponse, UIMessage, convertToModelMessages } from 'ai';
import { myAgent } from '@/lib/agents/my-agent';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  return createAgentUIStreamResponse({
    agent: myAgent,
    uiMessages: messages
  });
}
```

## Agent with Structured Output

```typescript
import { ToolLoopAgent, Output, stepCountIs } from 'ai';
import { z } from 'zod';

const analysisAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Analyze content and extract structured information.',
  tools: {
    fetchContent: tool({
      description: 'Fetch content from a URL',
      inputSchema: z.object({ url: z.string() }),
      execute: async ({ url }) => {
        const res = await fetch(url);
        return { content: await res.text() };
      },
    }),
  },
  output: Output.object({
    schema: z.object({
      sentiment: z.enum(['positive', 'neutral', 'negative']),
      summary: z.string(),
      keyPoints: z.array(z.string()),
      topics: z.array(z.string()),
    }),
  }),
  stopWhen: stepCountIs(10),
});

const result = await analysisAgent.generate({
  prompt: 'Analyze the content at https://example.com/article',
});

// result.output is typed according to the schema
console.log(result.output.sentiment);
console.log(result.output.keyPoints);
```

## Loop Control with stopWhen

```typescript
import { stepCountIs, hasToolCall } from 'ai';

const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Complete tasks step by step.',
  tools: {
    search: tool({ ... }),
    analyze: tool({ ... }),
    finalize: tool({ ... }),
  },
  // Multiple stop conditions - stops when ANY is met
  stopWhen: [
    stepCountIs(15),           // Max 15 steps
    hasToolCall('finalize'),   // Or when finalize is called
  ],
});
```

### Custom Stop Conditions

```typescript
import { StopCondition } from 'ai';

// Stop when answer marker is found
const hasAnswerMarker: StopCondition = ({ steps }) => {
  const lastStep = steps[steps.length - 1];
  if (lastStep?.text?.includes('FINAL ANSWER:')) {
    return { stop: true, reason: 'Found answer marker' };
  }
  return { stop: false };
};

// Stop based on token budget
const withinTokenBudget = (maxTokens: number): StopCondition => {
  return ({ steps }) => {
    const totalTokens = steps.reduce(
      (sum, step) => sum + (step.usage?.totalTokens || 0),
      0
    );
    if (totalTokens >= maxTokens) {
      return { stop: true, reason: `Token budget exceeded: ${totalTokens}` };
    }
    return { stop: false };
  };
};

const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Find and summarize information.',
  tools: { ... },
  stopWhen: [
    stepCountIs(20),
    hasAnswerMarker,
    withinTokenBudget(10000),
  ],
});
```

## Dynamic Configuration with prepareStep

The `prepareStep` callback allows dynamic modification before each step:

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Research and analyze topics thoroughly.',
  tools: {
    search: tool({ ... }),
    analyze: tool({ ... }),
    summarize: tool({ ... }),
  },
  prepareStep: ({ step, messages, steps }) => {
    // Phase 1 (steps 0-2): Only search
    if (step < 3) {
      return {
        activeTools: ['search'],
        toolChoice: 'required',
      };
    }

    // Phase 2 (steps 3-5): Search and analyze
    if (step < 6) {
      return {
        activeTools: ['search', 'analyze'],
        toolChoice: 'auto',
      };
    }

    // Phase 3 (steps 6+): All tools, force summarize
    if (step === 6) {
      return {
        activeTools: ['summarize'],
        toolChoice: { type: 'tool', toolName: 'summarize' },
      };
    }

    return {
      activeTools: ['search', 'analyze', 'summarize'],
      toolChoice: 'auto',
    };
  },
  stopWhen: stepCountIs(10),
});
```

### Dynamic Model Selection

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'), // Default model
  instructions: 'Process requests efficiently.',
  tools: { ... },
  prepareStep: ({ step, messages }) => {
    // Use faster model for simple steps
    if (step < 2) {
      return {
        model: openai('gpt-4o-mini'),
      };
    }
    // Use more capable model for complex steps
    return {
      model: openai('gpt-4o'),
    };
  },
});
```

### Message Trimming for Long Conversations

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Handle long conversations.',
  tools: { ... },
  prepareStep: ({ messages }) => {
    // Keep only last 20 messages to stay within context limits
    if (messages.length > 20) {
      return {
        messages: messages.slice(-20),
      };
    }
    return {};
  },
});
```

## Call Options (Type-Safe Arguments)

Pass dynamic, type-safe arguments when calling agents:

```typescript
const ragAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Answer questions based on provided documents.',
  tools: {
    searchDocs: tool({
      description: 'Search through documents',
      inputSchema: z.object({ query: z.string() }),
      execute: async ({ query }, { documents }) => {
        // Access documents from call options
        return documents.filter(d => d.content.includes(query));
      },
    }),
  },
  callOptions: {
    documents: z.array(z.object({
      id: z.string(),
      content: z.string(),
    })),
  },
});

// Use with type-safe call options
const result = await ragAgent.generate({
  prompt: 'What do the documents say about AI?',
  documents: [
    { id: '1', content: 'AI is transforming industries...' },
    { id: '2', content: 'Machine learning enables...' },
  ],
});
```

## Type-Safe UIMessage Inference

```typescript
import { InferAgentUIMessage } from 'ai';
import { useChat } from '@ai-sdk/react';
import { myAgent } from '@/lib/agents/my-agent';

// Infer message types from agent
export type MyAgentUIMessage = InferAgentUIMessage<typeof myAgent>;

export function AgentChat() {
  const { messages } = useChat<MyAgentUIMessage>();

  return (
    <div>
      {messages.map((m) => (
        <div key={m.id}>
          {m.parts.map((part, i) => {
            // TypeScript knows exact part types
            if (part.type === 'text') {
              return <span key={i}>{part.text}</span>;
            }
            if (part.type === 'tool-call') {
              return <div key={i}>Calling: {part.toolName}</div>;
            }
            return null;
          })}
        </div>
      ))}
    </div>
  );
}
```

## Best Practices for Agent Instructions

### Basic Instructions

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: `You are an expert research assistant.
Your role is to find accurate, up-to-date information and present it clearly.`,
  tools: { ... },
});
```

### Behavioral Guidelines

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: `You are a customer support agent.

GUIDELINES:
- Always be polite and professional
- Verify customer identity before sharing account details
- Escalate complex issues to human support
- Never make promises you can't keep

TOOL USAGE:
- Use searchKnowledgeBase first for common questions
- Use lookupOrder for order-related queries
- Use createTicket for issues requiring human follow-up`,
  tools: { ... },
});
```

### Constraints and Boundaries

```typescript
const agent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: `You are a financial advisor assistant.

CONSTRAINTS:
- Never provide specific investment advice
- Always include disclaimers about financial decisions
- Recommend consulting a licensed professional for complex matters
- Do not execute transactions without explicit confirmation

APPROVED ACTIONS:
- Explain financial concepts
- Show account balances and history
- Calculate projections based on user inputs`,
  tools: { ... },
});
```

## Multi-Agent Patterns

### Sequential Agents

```typescript
const researchAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Research and gather information.',
  tools: { search: tool({ ... }) },
});

const analysisAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'Analyze and synthesize information.',
  tools: { analyze: tool({ ... }) },
});

async function processRequest(prompt: string) {
  // Step 1: Research
  const research = await researchAgent.generate({
    prompt: `Research: ${prompt}`,
  });

  // Step 2: Analyze
  const analysis = await analysisAgent.generate({
    prompt: `Analyze this research and provide insights:\n\n${research.text}`,
  });

  return analysis.text;
}
```

### Agent as Tool

```typescript
const subAgent = new ToolLoopAgent({
  model: openai('gpt-4o-mini'),
  instructions: 'You are a specialized calculator.',
  tools: {
    calculate: tool({ ... }),
  },
});

const mainAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'You are a general assistant.',
  tools: {
    useCalculator: tool({
      description: 'Use the calculator agent for complex math',
      inputSchema: z.object({
        expression: z.string(),
      }),
      execute: async ({ expression }) => {
        const result = await subAgent.generate({
          prompt: `Calculate: ${expression}`,
        });
        return { result: result.text };
      },
    }),
    search: tool({ ... }),
  },
});
```

## When to Use Agents vs Core Functions

**Use ToolLoopAgent when:**
- Building complex multi-step workflows
- Need reusable agent configurations
- Want automatic loop management
- Building chat interfaces with tool use

**Use generateText/streamText directly when:**
- Need complete control over the loop
- Building deterministic workflows
- Simple single-step operations
- Custom orchestration patterns
