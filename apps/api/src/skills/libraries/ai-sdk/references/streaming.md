# AI SDK v6 Streaming Patterns

> **CRITICAL**: The `useChat` hook does NOT provide `input`, `handleInputChange`, or `handleSubmit`. You MUST manage input state yourself with `useState` and use `sendMessage()` to send messages.

## Basic Streaming with useChat

```typescript
// components/chat.tsx
'use client';

import { useState } from 'react';
import { useChat } from '@ai-sdk/react';

export function Chat() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, error, regenerate, stop } = useChat({
    transport: new DefaultChatTransport({
      api: `/api/chat`
    }),
    onFinish: (message) => {
      console.log('Message complete:', message);
    },
    onError: (error) => {
      console.error('Chat error:', error);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage({ text: input });
    setInput('');
  };

  return (
    <div>
      {messages.map((m) => (
        <div key={m.id}>
          <strong>{m.role}:</strong>
          {m.parts.map((part, i) => {
            if (part.type === 'text') {
              return <span key={i}>{part.text}</span>;
            }
            if (part.type === 'tool-call') {
              return <div key={i}>Calling: {part.toolName}</div>;
            }
            if (part.type === 'tool-result') {
              return <pre key={i}>{JSON.stringify(part.result, null, 2)}</pre>;
            }
            return null;
          })}
        </div>
      ))}

      {error && (
        <div className="text-red-500">
          Error: {error.message}
          <button onClick={() => regenerate()}>Retry</button>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <input value={input} onChange={(e) => setInput(e.target.value)} />
        {status === 'streaming' ? (
          <button type="button" onClick={stop}>Stop</button>
        ) : (
          <button type="submit">Send</button>
        )}
      </form>
    </div>
  );
}
```

## Streaming with System Message

```typescript
const [input, setInput] = useState('');
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({
    api: `/api/chat`
  }),
  initialMessages: [
    {
      id: 'system',
      role: 'system',
      parts: [{ type: 'text', text: 'You are a helpful assistant that speaks like a pirate.' }],
    },
  ],
});
```

## Streaming Text Completion (useCompletion)

```typescript
'use client';

import { useCompletion } from '@ai-sdk/react';

export function TextCompletion() {
  const { completion, input, handleInputChange, handleSubmit, isLoading } =
    useCompletion({
      transport: new DefaultChatTransport({
        api: `/api/chat`
      }),
    });

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="Enter prompt..."
        />
        <button type="submit" disabled={isLoading}>
          Generate
        </button>
      </form>
      <div>{completion}</div>
    </div>
  );
}
```

## Server-Side Streaming with UIMessage

```typescript
// app/api/chat/route.ts
import { openai } from '@ai-sdk/openai';
import { streamText, UIMessage, convertToModelMessages } from 'ai';

export async function POST(request: Request) {
  const { messages }: { messages: UIMessage[] } = await request.json();

  const result = streamText({
    model: openai('gpt-4o'),
    messages: await convertToModelMessages(messages),
    onChunk: ({ chunk }) => {
      console.log('Received chunk:', chunk);
    },
    onFinish: ({ text, usage }) => {
      console.log('Finished:', { text, usage });
      // Save to database, analytics, etc.
    },
  });

  return result.toUIMessageStreamResponse();
}
```

## Streaming with Custom Headers

```typescript
const result = streamText({
  model: openai('gpt-4o'),
  messages: await convertToModelMessages(messages),
});

return result.toUIMessageStreamResponse({
  headers: {
    'X-Custom-Header': 'value',
  },
});
```

## Custom Data Streaming with createUIMessageStream

```typescript
// Define custom message types
import { UIMessage, createUIMessageStream, createUIMessageStreamResponse } from 'ai';

export type MyUIMessage = UIMessage<
  never,
  {
    weather: { city: string; weather?: string; status: 'loading' | 'success' };
    notification: { message: string; level: 'info' | 'warning' | 'error' };
  }
>;

// Server-side streaming with custom data
export async function POST(request: Request) {
  const { messages } = await request.json();

  return createUIMessageStreamResponse({
    execute: async (writer) => {
      // Send a transient notification (won't persist in history)
      writer.write({
        type: 'data-notification',
        data: { message: 'Processing your request...', level: 'info' },
      });

      // Stream data part with loading state
      writer.write({
        type: 'data-weather',
        id: 'weather-1',
        data: { city: 'San Francisco', status: 'loading' },
      });

      // Merge with text streaming
      const result = streamText({
        model: openai('gpt-4o'),
        messages: await convertToModelMessages(messages),
      });

      writer.merge(result.toUIMessageStream());

      // Update the data part (uses same ID for reconciliation)
      writer.write({
        type: 'data-weather',
        id: 'weather-1',
        data: { city: 'San Francisco', weather: 'Sunny, 72°F', status: 'success' },
      });
    },
  });
}
```

## Client-Side Custom Data Handling

```typescript
'use client';

import { useChat } from '@ai-sdk/react';

type MyUIMessage = UIMessage<
  never,
  {
    weather: { city: string; weather?: string; status: 'loading' | 'success' };
    notification: { message: string; level: 'info' | 'warning' | 'error' };
  }
>;

export function Chat() {
  const { messages } = useChat<MyUIMessage>({
    transport: new DefaultChatTransport({
      api: `/api/chat`
    }),
    // Handle transient data (not in message.parts)
    onData: (dataPart) => {
      if (dataPart.type === 'data-notification') {
        showToast(dataPart.data.message);
      }
    },
  });

  return (
    <div>
      {messages.map((message) => (
        <div key={message.id}>
          {message.parts.map((part, i) => {
            if (part.type === 'text') {
              return <span key={i}>{part.text}</span>;
            }
            if (part.type === 'data-weather') {
              return (
                <div key={i}>
                  {part.data.status === 'loading'
                    ? `Loading weather for ${part.data.city}...`
                    : `${part.data.city}: ${part.data.weather}`
                  }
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

## Reading UI Message Streams (Non-Chat Contexts)

```typescript
import { readUIMessageStream, streamText } from 'ai';

async function processStream() {
  const result = streamText({
    model: openai('gpt-4o'),
    prompt: 'Explain quantum computing',
  });

  for await (const uiMessage of readUIMessageStream({
    stream: result.toUIMessageStream(),
  })) {
    // Process each message state as it builds
    console.log('Current message state:', uiMessage);

    for (const part of uiMessage.parts) {
      if (part.type === 'text') {
        console.log('Text:', part.text);
      }
      if (part.type === 'tool-call') {
        console.log('Tool call:', part.toolName, part.args);
      }
      if (part.type === 'tool-result') {
        console.log('Tool result:', part.result);
      }
    }
  }
}
```

## Streaming with Sources (RAG)

```typescript
export async function POST(request: Request) {
  const { messages, documents } = await request.json();

  return createUIMessageStreamResponse({
    execute: async (writer) => {
      // Stream source references
      for (const doc of documents) {
        writer.write({
          type: 'source',
          source: {
            type: 'document',
            id: doc.id,
            title: doc.title,
            url: doc.url,
          },
        });
      }

      // Stream the response
      const result = streamText({
        model: openai('gpt-4o'),
        messages: await convertToModelMessages(messages),
        system: `Answer based on these documents: ${JSON.stringify(documents)}`,
      });

      writer.merge(result.toUIMessageStream());
    },
  });
}
```

## Streaming Object Generation (Deprecated Pattern)

> **Note:** `streamObject` is deprecated. Use `streamText` with `output` instead.

```typescript
import { openai } from '@ai-sdk/openai';
import { streamText, Output } from 'ai';
import { z } from 'zod';

export async function POST(request: Request) {
  const result = streamText({
    model: openai('gpt-4o'),
    prompt: 'Generate a recipe for chocolate cake',
    output: Output.object({
      schema: z.object({
        recipe: z.object({
          name: z.string(),
          ingredients: z.array(z.string()),
        }),
      }),
    }),
  });

  return result.toUIMessageStreamResponse();
}
```

## Type-Safe UIMessage Inference

```typescript
import { useChat, InferAgentUIMessage } from '@ai-sdk/react';
import { myAgent } from '@/lib/agents/my-agent';

// Infer types from your agent
export type MyAgentUIMessage = InferAgentUIMessage<typeof myAgent>;

export function Chat() {
  const { messages } = useChat<MyAgentUIMessage>();

  // messages is now fully typed based on your agent's output
  return (
    <div>
      {messages.map((m) => (
        <div key={m.id}>
          {m.parts.map((part, i) => {
            // TypeScript knows exact part types from agent
            if (part.type === 'text') {
              return <span key={i}>{part.text}</span>;
            }
            return null;
          })}
        </div>
      ))}
    </div>
  );
}
```
