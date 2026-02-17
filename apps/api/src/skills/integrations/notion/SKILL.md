---
name: notion
description: Workspace and knowledge management API. Use for creating pages, managing databases, querying content, adding blocks, and building knowledge bases. Ideal for documentation, task tracking, CMS, and note-taking apps.
category: integration
requires: NOTION_API_KEY or NOTION_ACCESS_TOKEN
tags: [workspace, database, pages, blocks, knowledge-base, cms]
scripts:
  - file: test-api-key.js
    description: Verify API key/token and check workspace/page access
    trigger: preflight
---

# Notion Workspace Integration

Notion is an all-in-one workspace for notes, docs, and databases. This integration allows you to create pages, manage databases, add content blocks, and build knowledge bases programmatically.

## Pre-flight Check

Before writing any code, verify your credentials work:

```bash
node .skills/integrations/notion/scripts/test-api-key.js
```

---

## Quick Start

Install the SDK:
```bash
npm install @notionhq/client
```

## Initialize Client

```typescript
// lib/notion.ts
import { Client } from '@notionhq/client';

// Works with either NOTION_API_KEY (internal integration)
// or NOTION_ACCESS_TOKEN (OAuth)
export const notion = new Client({
  auth: process.env.NOTION_API_KEY || process.env.NOTION_ACCESS_TOKEN!,
});
```

**Authentication Options:**
- `NOTION_API_KEY`: For internal integrations where you control the workspace
- `NOTION_ACCESS_TOKEN`: For OAuth integrations where users connect their own workspaces

---

## Core Methods Overview

### 1. Pages - Create and Manage Content

Create pages in a database or under another page.

```typescript
import { notion } from '@/lib/notion';

// Create page in a database
const page = await notion.pages.create({
  parent: { database_id: 'database-id' },
  properties: {
    Name: {
      title: [{ text: { content: 'Meeting Notes' } }],
    },
    Status: {
      select: { name: 'In Progress' },
    },
    Date: {
      date: { start: '2025-01-15' },
    },
  },
});

console.log('Created page:', page.id);

// Retrieve a page
const retrievedPage = await notion.pages.retrieve({
  page_id: 'page-id',
});

// Update page properties
await notion.pages.update({
  page_id: 'page-id',
  properties: {
    Status: {
      select: { name: 'Completed' },
    },
  },
});

// Archive (soft delete) a page
await notion.pages.update({
  page_id: 'page-id',
  archived: true,
});
```

**Page Response Structure:**
```typescript
interface Page {
  id: string;
  object: 'page';
  created_time: string;
  last_edited_time: string;
  created_by: { id: string };
  last_edited_by: { id: string };
  parent: { type: string; database_id?: string; page_id?: string };
  archived: boolean;
  properties: Record<string, PropertyValue>;
  url: string;
}
```

### 2. Databases - Query and Manage

Query databases with filters, sorts, and pagination.

```typescript
// Query a database with filters
const response = await notion.databases.query({
  database_id: 'database-id',
  filter: {
    and: [
      {
        property: 'Status',
        select: { equals: 'In Progress' },
      },
      {
        property: 'Priority',
        select: { equals: 'High' },
      },
    ],
  },
  sorts: [
    { property: 'Created', direction: 'descending' },
  ],
  page_size: 50,
});

for (const page of response.results) {
  console.log(page.id);
}

// Handle pagination
if (response.has_more) {
  const nextPage = await notion.databases.query({
    database_id: 'database-id',
    start_cursor: response.next_cursor!,
  });
}

// Retrieve database schema
const database = await notion.databases.retrieve({
  database_id: 'database-id',
});

console.log('Properties:', Object.keys(database.properties));
```

**Database Query Response:**
```typescript
interface QueryResponse {
  object: 'list';
  results: Page[];
  has_more: boolean;
  next_cursor: string | null;
  type: 'page_or_database';
}
```

### 3. Blocks - Add Content to Pages

Append content blocks to pages (paragraphs, headings, lists, code, etc.).

```typescript
// Append blocks to a page
await notion.blocks.children.append({
  block_id: 'page-id', // Can be page ID or block ID
  children: [
    {
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: 'Meeting Summary' } }],
      },
    },
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Key discussion points from today\'s meeting.' } },
        ],
      },
    },
    {
      type: 'bulleted_list_item',
      bulleted_list_item: {
        rich_text: [{ type: 'text', text: { content: 'Action item 1' } }],
      },
    },
    {
      type: 'to_do',
      to_do: {
        rich_text: [{ type: 'text', text: { content: 'Follow up with team' } }],
        checked: false,
      },
    },
    {
      type: 'code',
      code: {
        rich_text: [{ type: 'text', text: { content: 'console.log("Hello");' } }],
        language: 'typescript',
      },
    },
  ],
});

// Retrieve block children
const blocks = await notion.blocks.children.list({
  block_id: 'page-id',
  page_size: 100,
});

// Update a block
await notion.blocks.update({
  block_id: 'block-id',
  paragraph: {
    rich_text: [{ type: 'text', text: { content: 'Updated content' } }],
  },
});

// Delete a block
await notion.blocks.delete({
  block_id: 'block-id',
});
```

**Supported Block Types:**
- Text: `paragraph`, `heading_1`, `heading_2`, `heading_3`, `quote`, `callout`
- Lists: `bulleted_list_item`, `numbered_list_item`, `to_do`, `toggle`
- Media: `image`, `video`, `file`, `pdf`, `bookmark`, `embed`
- Code: `code` (with language support)
- Structure: `divider`, `table_of_contents`, `breadcrumb`, `column_list`

### 4. Search - Find Pages and Databases

Search across your workspace.

```typescript
// Search by title
const results = await notion.search({
  query: 'Meeting Notes',
  filter: {
    property: 'object',
    value: 'page', // or 'database'
  },
  sort: {
    direction: 'descending',
    timestamp: 'last_edited_time',
  },
  page_size: 10,
});

for (const result of results.results) {
  if (result.object === 'page') {
    console.log('Page:', result.id);
  }
}
```

### 5. Users - List Workspace Members

```typescript
// List all users
const users = await notion.users.list({});

for (const user of users.results) {
  console.log(`${user.name} (${user.type})`);
}

// Get current bot user
const me = await notion.users.me({});
console.log('Bot:', me.name);

// Retrieve specific user
const user = await notion.users.retrieve({
  user_id: 'user-id',
});
```

**User Response Structure:**
```typescript
interface User {
  id: string;
  object: 'user';
  type: 'person' | 'bot';
  name: string | null;
  avatar_url: string | null;
  // For person type
  person?: { email: string };
  // For bot type
  bot?: { owner: { type: string } };
}
```

### 6. Comments - Add Discussions

```typescript
// Add comment to a page
const comment = await notion.comments.create({
  parent: { page_id: 'page-id' },
  rich_text: [
    { type: 'text', text: { content: 'Great progress on this!' } },
  ],
});

// List comments on a page
const comments = await notion.comments.list({
  block_id: 'page-id',
});

for (const c of comments.results) {
  console.log(c.rich_text[0]?.plain_text);
}
```

---

## Common Use Cases

### CMS/Blog Backend

```typescript
// actions/blog.ts
'use server';

import { notion } from '@/lib/notion';

const BLOG_DATABASE_ID = process.env.NOTION_BLOG_DATABASE_ID!;

export async function getPublishedPosts() {
  const response = await notion.databases.query({
    database_id: BLOG_DATABASE_ID,
    filter: {
      property: 'Status',
      select: { equals: 'Published' },
    },
    sorts: [
      { property: 'Published Date', direction: 'descending' },
    ],
  });

  return response.results.map((page: any) => ({
    id: page.id,
    title: page.properties.Name.title[0]?.plain_text || 'Untitled',
    slug: page.properties.Slug?.rich_text[0]?.plain_text,
    publishedDate: page.properties['Published Date']?.date?.start,
    excerpt: page.properties.Excerpt?.rich_text[0]?.plain_text,
  }));
}

export async function getPostContent(pageId: string) {
  const blocks = await notion.blocks.children.list({
    block_id: pageId,
    page_size: 100,
  });

  return blocks.results;
}
```

### Task/Project Database

```typescript
// actions/tasks.ts
'use server';

import { notion } from '@/lib/notion';

const TASKS_DATABASE_ID = process.env.NOTION_TASKS_DATABASE_ID!;

export async function createTask(data: {
  title: string;
  description?: string;
  assignee?: string;
  dueDate?: string;
  priority?: 'Low' | 'Medium' | 'High';
}) {
  const page = await notion.pages.create({
    parent: { database_id: TASKS_DATABASE_ID },
    properties: {
      Name: {
        title: [{ text: { content: data.title } }],
      },
      Status: {
        select: { name: 'To Do' },
      },
      Priority: {
        select: { name: data.priority || 'Medium' },
      },
      ...(data.dueDate && {
        'Due Date': {
          date: { start: data.dueDate },
        },
      }),
      ...(data.assignee && {
        Assignee: {
          people: [{ id: data.assignee }],
        },
      }),
    },
    ...(data.description && {
      children: [
        {
          type: 'paragraph',
          paragraph: {
            rich_text: [{ type: 'text', text: { content: data.description } }],
          },
        },
      ],
    }),
  });

  return { id: page.id, url: (page as any).url };
}

export async function getTasksByStatus(status: string) {
  const response = await notion.databases.query({
    database_id: TASKS_DATABASE_ID,
    filter: {
      property: 'Status',
      select: { equals: status },
    },
  });

  return response.results;
}

export async function updateTaskStatus(pageId: string, status: string) {
  await notion.pages.update({
    page_id: pageId,
    properties: {
      Status: {
        select: { name: status },
      },
    },
  });
}
```

### Knowledge Base Builder

```typescript
// actions/knowledge-base.ts
'use server';

import { notion } from '@/lib/notion';

export async function createDocPage(
  parentPageId: string,
  title: string,
  content: string
) {
  // Create page under parent
  const page = await notion.pages.create({
    parent: { page_id: parentPageId },
    properties: {
      title: {
        title: [{ text: { content: title } }],
      },
    },
  });

  // Add content blocks
  await notion.blocks.children.append({
    block_id: page.id,
    children: [
      {
        type: 'paragraph',
        paragraph: {
          rich_text: [{ type: 'text', text: { content } }],
        },
      },
    ],
  });

  return page;
}

export async function searchDocs(query: string) {
  const results = await notion.search({
    query,
    filter: { property: 'object', value: 'page' },
    page_size: 20,
  });

  return results.results;
}
```

### Meeting Notes Automation

```typescript
// actions/meetings.ts
'use server';

import { notion } from '@/lib/notion';

const MEETINGS_DATABASE_ID = process.env.NOTION_MEETINGS_DATABASE_ID!;

export async function createMeetingNotes(data: {
  title: string;
  date: string;
  attendees: string[];
  agenda: string[];
}) {
  const page = await notion.pages.create({
    parent: { database_id: MEETINGS_DATABASE_ID },
    properties: {
      Name: {
        title: [{ text: { content: data.title } }],
      },
      Date: {
        date: { start: data.date },
      },
      Attendees: {
        people: data.attendees.map(id => ({ id })),
      },
    },
    children: [
      {
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: 'Agenda' } }],
        },
      },
      ...data.agenda.map(item => ({
        type: 'bulleted_list_item' as const,
        bulleted_list_item: {
          rich_text: [{ type: 'text' as const, text: { content: item } }],
        },
      })),
      {
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: 'Notes' } }],
        },
      },
      {
        type: 'paragraph',
        paragraph: {
          rich_text: [{ type: 'text', text: { content: '' } }],
        },
      },
      {
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: 'Action Items' } }],
        },
      },
      {
        type: 'to_do',
        to_do: {
          rich_text: [{ type: 'text', text: { content: '' } }],
          checked: false,
        },
      },
    ],
  });

  return page;
}
```

---

## API Route Pattern

```typescript
// app/api/notion/pages/route.ts
import { notion } from '@/lib/notion';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { databaseId, title, properties } = await request.json();

    const page = await notion.pages.create({
      parent: { database_id: databaseId },
      properties: {
        Name: {
          title: [{ text: { content: title } }],
        },
        ...properties,
      },
    });

    return NextResponse.json({ success: true, page });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status || 500 }
    );
  }
}
```

---

## Error Handling

```typescript
import {
  APIErrorCode,
  ClientErrorCode,
  isNotionClientError,
} from '@notionhq/client';

try {
  await notion.pages.retrieve({ page_id: 'invalid-id' });
} catch (error) {
  if (isNotionClientError(error)) {
    switch (error.code) {
      case APIErrorCode.ObjectNotFound:
        console.error('Page not found or not shared with integration');
        break;
      case APIErrorCode.Unauthorized:
        console.error('Invalid API key or token');
        break;
      case APIErrorCode.RateLimited:
        console.error('Rate limited - retry after delay');
        break;
      case APIErrorCode.ValidationError:
        console.error('Invalid request:', error.message);
        break;
      case ClientErrorCode.RequestTimeout:
        console.error('Request timed out');
        break;
      default:
        console.error('Notion API error:', error.message);
    }
  }
}
```

---

## Pagination Helper

```typescript
// lib/notion-helpers.ts
import { notion } from './notion';

export async function queryAllPages(databaseId: string, filter?: any) {
  const pages: any[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.databases.query({
      database_id: databaseId,
      filter,
      start_cursor: cursor,
      page_size: 100,
    });

    pages.push(...response.results);
    cursor = response.has_more ? response.next_cursor! : undefined;
  } while (cursor);

  return pages;
}

export async function getAllBlockChildren(blockId: string) {
  const blocks: any[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.blocks.children.list({
      block_id: blockId,
      start_cursor: cursor,
      page_size: 100,
    });

    blocks.push(...response.results);
    cursor = response.has_more ? response.next_cursor! : undefined;
  } while (cursor);

  return blocks;
}
```

---

## Available References

| Reference | Description |
|-----------|-------------|
| `references/pages.md` | Page creation, updates, properties, archiving |
| `references/databases.md` | Database queries, filters, sorts, pagination |
| `references/blocks.md` | Block types, rich text, append/update/delete |
| `references/properties.md` | All property types with formats and examples |
| `references/oauth.md` | OAuth flow for user-connected integrations |
| `references/webhooks.md` | Webhook setup, events, and handlers |
| `references/supabase-edge.md` | Edge function pattern for Expo mobile apps |

## Available Scripts

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/test-api-key.js` | Verify credentials and check workspace access | **Before writing any code** |

## Important Notes

- **Rate limits**: 3 requests per second average; implement exponential backoff
- **Permissions**: Integration must be explicitly shared with pages/databases
- **API version**: Always include `Notion-Version: 2022-06-28` header (SDK handles this)
- **Property access**: Only properties shared with the integration are returned
- **Block limits**: Max 100 blocks per append request; max 2 levels of nesting
- **Search**: Only searches pages/databases shared with the integration
- **Comments**: Requires separate "read comments" and "insert comments" capabilities
- **Pagination**: Max 100 results per request; use `start_cursor` for more
- **Archived pages**: Can be retrieved but not updated; use `archived: false` to restore
- **Internal vs OAuth**: Use `NOTION_API_KEY` for your workspace, `NOTION_ACCESS_TOKEN` for user workspaces
