---
name: ai-sdk
description: Build AI-powered features with Vercel AI SDK v6. Use for chat interfaces, streaming responses, tool calling, structured outputs, and AI agents with ToolLoopAgent.
category: library
tags: [ai, llm, streaming, chat, openai, anthropic, agents]
---

# Vercel AI SDK v6

## Quick Start

Install the SDK:
```bash
npm install ai @ai-sdk/openai @ai-sdk/react zod
# Or for Anthropic:
npm install ai @ai-sdk/anthropic @ai-sdk/react zod
```

## Environment Variables

```env
OPENAI_API_KEY=sk-...
# Or for Anthropic:
ANTHROPIC_API_KEY=sk-ant-...
# Or for Vercel AI Gateway:
AI_GATEWAY_API_KEY=your_key_here
```

---

## When to Read Reference Files

> **IMPORTANT**: Before implementing, check if your task matches any criteria below. If yes, READ the corresponding reference file FIRST.

| If your task involves... | READ THIS FIRST |
|--------------------------|-----------------|
| Custom streaming, `createUIMessageStream`, custom data parts, RAG with sources, `onData` callback, streaming indicators | `./references/streaming.md` |
| Tool definitions, tool approval (human-in-loop), `addToolResult`, `stopWhen` conditions, `toolChoice`, dynamic tool selection | `./references/tools.md` |
| `ToolLoopAgent`, multi-step agents, `prepareStep`, agent instructions, multi-agent patterns, structured output with agents | `./references/agents.md` |

**Examples:**
- Task: "Build a chat with tool calling" → Read `tools.md` first
- Task: "Create an AI agent" → Read `agents.md` first
- Task: "Stream custom data to the UI" → Read `streaming.md` first
- Task: "Simple chat interface" → This file is sufficient

---

## Frontend: useChat Hook

> **CRITICAL**: The `useChat` hook does NOT provide `input`, `handleInputChange`, or `handleSubmit`. You MUST manage input state yourself with `useState` and use `sendMessage()` to send messages.

### Basic Setup

```typescript
'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';

export function Chat() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status } = useChat();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage({ text: input });
    setInput('');
  };

  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`p-3 rounded-lg ${
              message.role === 'user' ? 'bg-blue-100 ml-auto' : 'bg-gray-100'
            } max-w-[80%]`}
          >
            {message.parts.map((part, i) => {
              if (part.type === 'text') {
                return <span key={i}>{part.text}</span>;
              }
              return null;
            })}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 p-2 border rounded"
            disabled={status === 'streaming'}
          />
          <button
            type="submit"
            disabled={status === 'streaming' || !input.trim()}
            className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
          >
            {status === 'streaming' ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}
```

### useChat Configuration Options

```typescript
const { messages, sendMessage, status, error, stop, setMessages, regenerate, addToolOutput } = useChat({
  // API endpoint (defaults to '/api/chat')
  transport: new DefaultChatTransport({
    api: `/api/chat`
  }),

  // Unique chat identifier (auto-generated if omitted)
  id: 'my-chat-id',

  // Initial messages to load
  initialMessages: [],

  // Custom HTTP headers
  headers: {
    'X-Custom-Header': 'value',
  },

  // Additional request body properties
  body: {
    customField: 'value',
  },

  // Custom transport (advanced)
  transport: customTransport,

  // Callbacks
  onFinish: (message) => {
    console.log('Response complete:', message);
  },

  onError: (error) => {
    console.error('Chat error:', error);
  },

  onToolCall: async ({ toolCall }) => {
    // Handle client-side tool execution
    console.log('Tool called:', toolCall.toolName);
  },
});
```

### useChat Return Values

| Property | Type | Description |
|----------|------|-------------|
| `messages` | `UIMessage[]` | Array of messages with id, role, parts, and metadata |
| `sendMessage` | `(message, options?) => void` | **Primary method to send messages** |
| `status` | `'submitted' \| 'streaming' \| 'ready' \| 'error'` | Current chat status |
| `error` | `Error \| undefined` | Error object when requests fail |
| `stop` | `() => void` | Abort ongoing streaming |
| `regenerate` | `(options?) => void` | Regenerate last assistant response or specific message by ID |
| `setMessages` | `(messages) => void` | Update messages locally (no API call) |
| `addToolOutput` | `(toolCallId, result) => void` | Provide tool execution results |
| `clearError` | `() => void` | Clear error state |
| `resumeStream` | `() => void` | Resume interrupted streams |
| `id` | `string` | Chat identifier |

> **Note**: There is NO `input`, `handleInputChange`, `handleSubmit`, `setInput`, `reload`, or `append`. Manage input with `useState` and use `sendMessage()`.

### Status Handling

```typescript
'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';

export function ChatWithStatus() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, error, stop, regenerate } = useChat();

  return (
    <div>
      {/* Status indicator */}
      <div className="mb-4">
        {status === 'streaming' && (
          <div className="flex items-center gap-2">
            <span className="animate-pulse">AI is thinking...</span>
            <button onClick={stop} className="text-red-500">
              Stop
            </button>
          </div>
        )}
        {status === 'error' && (
          <div className="text-red-500">
            Error: {error?.message}
            <button onClick={() => regenerate()} className="ml-2 underline">
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) =>
            part.type === 'text' ? <p key={i}>{part.text}</p> : null
          )}
        </div>
      ))}

      {/* Input */}
      <form onSubmit={(e) => { e.preventDefault(); sendMessage({ text: input }); setInput(''); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} />
        <button type="submit" disabled={status === 'streaming'}>Send</button>
      </form>
    </div>
  );
}
```

### Programmatic Message Control

```typescript
'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';

export function ChatWithControls() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, setMessages } = useChat();

  // Clear chat history
  const clearChat = () => {
    setMessages([]);
  };

  // Send message programmatically
  const sendPredefinedMessage = () => {
    sendMessage({ text: 'Explain this code...' });
  };

  // Edit a previous message (local only, doesn't trigger API)
  const editMessage = (messageId: string, newContent: string) => {
    setMessages(
      messages.map((m) =>
        m.id === messageId
          ? { ...m, parts: [{ type: 'text', text: newContent }] }
          : m
      )
    );
  };

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <button onClick={clearChat}>Clear Chat</button>
        <button onClick={sendPredefinedMessage}>Quick Question</button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); sendMessage({ text: input }); setInput(''); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type..." />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
```

### Handling Tool Calls on Frontend

```typescript
'use client';

import { useChat } from '@ai-sdk/react';

export function ChatWithTools() {
  const { messages } = useChat();

  return (
    <div>
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) => {
            switch (part.type) {
              case 'text':
                return <p key={i}>{part.text}</p>;

              case 'reasoning':
                return (
                  <details key={i} className="text-gray-500 text-sm">
                    <summary>Reasoning</summary>
                    <p>{part.text}</p>
                  </details>
                );

              // Tool parts follow naming: 'tool-{toolName}'
              case 'tool-weather':
                return (
                  <div key={i} className="bg-blue-50 p-2 rounded">
                    <strong>Weather:</strong> {part.output?.temperature}°F in{' '}
                    {part.output?.location}
                  </div>
                );

              case 'tool-search':
                return (
                  <div key={i} className="bg-green-50 p-2 rounded">
                    <strong>Search Results:</strong>
                    <ul>
                      {part.output?.results?.map((r: string, j: number) => (
                        <li key={j}>{r}</li>
                      ))}
                    </ul>
                  </div>
                );

              default:
                // Handle unknown tool types
                if (part.type.startsWith('tool-')) {
                  return (
                    <pre key={i} className="bg-gray-100 p-2 rounded text-xs">
                      {JSON.stringify(part, null, 2)}
                    </pre>
                  );
                }
                return null;
            }
          })}
        </div>
      ))}
    </div>
  );
}
```

### Tool State Handling

```typescript
'use client';

import { useChat } from '@ai-sdk/react';
import type { ToolUIPart } from 'ai';

export function ChatWithToolStates() {
  const { messages } = useChat();

  const renderToolPart = (part: ToolUIPart, key: number) => {
    // Tool states: 'input-streaming' | 'input-available' | 'output-available' | 'output-error'
    switch (part.state) {
      case 'input-streaming':
        return (
          <div key={key} className="animate-pulse">
            Preparing {part.type.replace('tool-', '')}...
          </div>
        );

      case 'input-available':
        return (
          <div key={key} className="text-yellow-600">
            Running {part.type.replace('tool-', '')}...
            <pre className="text-xs">{JSON.stringify(part.input, null, 2)}</pre>
          </div>
        );

      case 'output-available':
        return (
          <div key={key} className="text-green-600">
            ✓ {part.type.replace('tool-', '')} completed
            <pre className="text-xs">{JSON.stringify(part.output, null, 2)}</pre>
          </div>
        );

      case 'output-error':
        return (
          <div key={key} className="text-red-600">
            ✗ {part.type.replace('tool-', '')} failed: {part.error}
          </div>
        );
    }
  };

  return (
    <div>
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) => {
            if (part.type.startsWith('tool-')) {
              return renderToolPart(part as ToolUIPart, i);
            }
            if (part.type === 'text') {
              return <p key={i}>{part.text}</p>;
            }
            return null;
          })}
        </div>
      ))}
    </div>
  );
}
```

### Streaming Text Indicator

```typescript
'use client';

import { useChat } from '@ai-sdk/react';

export function ChatWithStreamingIndicator() {
  const { messages, status } = useChat();

  return (
    <div>
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) => {
            if (part.type === 'text') {
              return (
                <span key={i}>
                  {part.text}
                  {/* Show cursor when this text part is streaming */}
                  {part.state === 'streaming' && (
                    <span className="animate-pulse">▊</span>
                  )}
                </span>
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

---

## UIMessage Type Structure

```typescript
interface UIMessage<METADATA = unknown, DATA_PARTS = unknown, TOOLS = unknown> {
  id: string;
  role: 'system' | 'user' | 'assistant';
  metadata?: METADATA;
  parts: Array<UIMessagePart>;
}
```

### Message Part Types

| Part Type | Description | Key Properties |
|-----------|-------------|----------------|
| `text` | Text content | `text`, `state?` ('streaming' \| 'done') |
| `reasoning` | Model reasoning | `text`, `state?`, `providerMetadata?` |
| `tool-{name}` | Tool invocations | `state`, `input`, `output`, `error` |
| `source-url` | Reference URLs | `sourceId`, `url`, `title?` |
| `source-document` | Document sources | `sourceId`, `mediaType`, `title`, `filename?` |
| `file` | File attachments | `mediaType`, `url`, `filename?` |
| `data-{name}` | Custom data | `data` |
| `step-start` | Agent step boundary | Marks workflow steps |

### Typed UIMessage Example

```typescript
import { InferUITools, ToolSet, UIMessage, tool } from 'ai';
import { z } from 'zod';

// Define metadata schema
const metadataSchema = z.object({
  timestamp: z.string().datetime(),
  userId: z.string().optional(),
});

type MyMetadata = z.infer<typeof metadataSchema>;

// Define tools
const tools = {
  weather: tool({
    description: 'Get weather',
    inputSchema: z.object({ location: z.string() }),
    execute: async ({ location }) => ({ temp: 72, location }),
  }),
} satisfies ToolSet;

type MyTools = InferUITools<typeof tools>;

// Export typed message
export type MyUIMessage = UIMessage<MyMetadata, never, MyTools>;
```

---

## Backend: API Routes

### Basic Chat Route

```typescript
// app/api/chat/route.ts
import { openai } from '@ai-sdk/openai';
import { streamText, UIMessage, convertToModelMessages } from 'ai';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  const result = streamText({
    model: openai('gpt-4o'),
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
```

### With Tools and Multi-step

```typescript
// app/api/agent/route.ts
import { openai } from '@ai-sdk/openai';
import { streamText, tool, UIMessage, convertToModelMessages, stepCountIs } from 'ai';
import { z } from 'zod';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  const result = streamText({
    model: openai('gpt-4o'),
    messages: await convertToModelMessages(messages),
    tools: {
      getWeather: tool({
        description: 'Get current weather for a location',
        inputSchema: z.object({
          location: z.string().describe('City name'),
        }),
        execute: async ({ location }) => {
          return { temperature: 72, condition: 'sunny', location };
        },
      }),
      searchWeb: tool({
        description: 'Search the web for information',
        inputSchema: z.object({
          query: z.string().describe('Search query'),
        }),
        execute: async ({ query }) => {
          return { results: [`Result for: ${query}`] };
        },
      }),
    },
    stopWhen: stepCountIs(5), // Allow up to 5 tool calls
  });

  return result.toUIMessageStreamResponse();
}
```

### createUIMessageStream for Custom Streams

```typescript
// app/api/custom/route.ts
import { createUIMessageStream, UIMessage } from 'ai';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  const stream = createUIMessageStream({
    execute: async (writer) => {
      // Write custom text parts
      writer.write({ type: 'text-start' });
      writer.write({ type: 'text-delta', text: 'Hello, ' });
      writer.write({ type: 'text-delta', text: 'world!' });
      writer.write({ type: 'text-end' });

      // Merge another stream (e.g., from streamText)
      const result = streamText({
        model: openai('gpt-4o'),
        prompt: 'Continue the conversation...',
      });
      writer.merge(result.toUIMessageStream());
    },

    onFinish: ({ messages, responseMessage, isContinuation }) => {
      // Save to database, log, etc.
      console.log('Stream finished:', responseMessage);
    },

    onError: (error) => {
      console.error('Stream error:', error);
      return error.message; // Return error message string
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}
```

---

## Structured Output

> **Note:** `generateObject` and `streamObject` are deprecated. Use `generateText`/`streamText` with `output` instead.

```typescript
// app/api/extract/route.ts
import { openai } from '@ai-sdk/openai';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const RecipeSchema = z.object({
  name: z.string(),
  ingredients: z.array(z.object({
    item: z.string(),
    amount: z.string(),
  })),
  steps: z.array(z.string()),
  cookingTime: z.number(),
});

export async function POST(request: Request) {
  const { prompt } = await request.json();

  const { output } = await generateText({
    model: openai('gpt-4o'),
    prompt: `Extract a recipe from: ${prompt}`,
    output: Output.object({ schema: RecipeSchema }),
  });

  return Response.json(output);
}
```

---

## ToolLoopAgent (Recommended for Complex Agents)

```typescript
// lib/agents/weather-agent.ts
import { ToolLoopAgent, tool, stepCountIs, Output } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';

export const weatherAgent = new ToolLoopAgent({
  model: openai('gpt-4o'),
  instructions: 'You are a helpful weather assistant.',
  tools: {
    getWeather: tool({
      description: 'Get current weather for a location',
      inputSchema: z.object({
        location: z.string().describe('City name'),
      }),
      execute: async ({ location }) => {
        return { temperature_f: 72, condition: 'sunny', location };
      },
    }),
  },
  stopWhen: stepCountIs(10),
});

// Usage
const result = await weatherAgent.generate({
  prompt: 'What is the weather in San Francisco?',
});
```

### Agent in API Route

```typescript
// app/api/agent/route.ts
import { createAgentUIStreamResponse, UIMessage, convertToModelMessages } from 'ai';
import { weatherAgent } from '@/lib/agents/weather-agent';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  return createAgentUIStreamResponse({
    agent: weatherAgent,
    messages: await convertToModelMessages(messages),
  });
}
```

---

## Server Actions

```typescript
// actions/ai.ts
'use server';

import { openai } from '@ai-sdk/openai';
import { generateText } from 'ai';

export async function summarizeText(text: string) {
  const { text: summary } = await generateText({
    model: openai('gpt-4o-mini'),
    prompt: `Summarize the following text in 2-3 sentences:\n\n${text}`,
  });

  return summary;
}
```

---

## Using Different Providers

### Anthropic
```typescript
import { anthropic } from '@ai-sdk/anthropic';
import { streamText } from 'ai';

const result = streamText({
  model: anthropic('claude-sonnet-4-20250514'),
  messages: await convertToModelMessages(messages),
});
```

### Vercel AI Gateway
```typescript
import { streamText } from 'ai';

const result = streamText({
  model: 'anthropic/claude-sonnet-4.5',
  messages: await convertToModelMessages(messages),
});
```

---

## Key v6 Changes

| Old (v5) | New (v6) |
|----------|----------|
| `import { useChat } from 'ai/react'` | `import { useChat } from '@ai-sdk/react'` |
| `handleSubmit`, `handleInputChange`, `input` | **REMOVED** — use `useState` + `sendMessage({ text })` |
| `append({ role, content })` | `sendMessage({ text })` |
| `reload()` | `regenerate()` |
| `message.content` | `message.parts` (array of parts) |
| `convertToCoreMessages` | `convertToModelMessages` |
| `result.toDataStreamResponse()` | `result.toUIMessageStreamResponse()` |
| `Experimental_Agent` | `ToolLoopAgent` |
| `system:` option | `instructions:` option |
| `maxSteps: 5` | `stopWhen: stepCountIs(5)` |
| `generateObject()` | `generateText({ output: Output.object() })` |

---

## Common Patterns & Best Practices

### 1. Always Convert Messages on Server
```typescript
// ✅ Correct
const result = streamText({
  model: openai('gpt-4o'),
  messages: await convertToModelMessages(messages), // UIMessage[] → ModelMessage[]
});

// ❌ Wrong - passing UIMessage directly
const result = streamText({
  model: openai('gpt-4o'),
  messages: messages, // Won't work properly
});
```

### 2. Handle All Message Part Types
```typescript
// ✅ Handle text and tools
{message.parts.map((part, i) => {
  if (part.type === 'text') return <Text key={i} part={part} />;
  if (part.type.startsWith('tool-')) return <ToolResult key={i} part={part} />;
  return null; // Ignore unknown types
})}
```

### 3. Disable Input During Streaming
```typescript
<input
  disabled={status === 'streaming'}
  // ...
/>
<button disabled={status === 'streaming'}>Send</button>
```

### 4. Set stopWhen for Tool Loops
```typescript
// ✅ Prevent infinite loops
const result = streamText({
  tools: { /* ... */ },
  stopWhen: stepCountIs(5), // Required when using tools
});
```

### 5. Never Expose API Keys to Client
```typescript
// ✅ Server-side only
// app/api/chat/route.ts
import { openai } from '@ai-sdk/openai'; // Uses OPENAI_API_KEY env var

// ❌ Never in client components
// 'use client'
// import { openai } from '@ai-sdk/openai'; // NEVER DO THIS
```

