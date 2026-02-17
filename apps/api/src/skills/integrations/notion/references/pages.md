# Notion Pages Reference

Comprehensive guide to creating, retrieving, updating, and archiving pages in Notion.

## Page Parent Types

Pages can be created under different parents:

```typescript
// 1. Page inside a database (most common)
parent: { database_id: 'database-uuid' }

// 2. Page under another page
parent: { page_id: 'parent-page-uuid' }

// 3. Workspace root (public integrations only)
parent: { workspace: true }
```

---

## Create Page

### In a Database

```typescript
import { notion } from '@/lib/notion';

const page = await notion.pages.create({
  parent: { database_id: 'your-database-id' },
  properties: {
    // Title property (required - name varies by database)
    Name: {
      title: [
        {
          type: 'text',
          text: { content: 'My Page Title' },
        },
      ],
    },
    // Other properties based on database schema
    Status: {
      select: { name: 'In Progress' },
    },
    Priority: {
      select: { name: 'High' },
    },
    'Due Date': {
      date: { start: '2025-01-20' },
    },
    Tags: {
      multi_select: [
        { name: 'Engineering' },
        { name: 'Backend' },
      ],
    },
    Assignee: {
      people: [{ id: 'user-uuid' }],
    },
  },
  // Optional: Add initial content blocks
  children: [
    {
      type: 'heading_2',
      heading_2: {
        rich_text: [{ type: 'text', text: { content: 'Overview' } }],
      },
    },
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: 'Page content here...' } }],
      },
    },
  ],
});

console.log('Created page:', page.id, page.url);
```

### Under Another Page

```typescript
const childPage = await notion.pages.create({
  parent: { page_id: 'parent-page-id' },
  properties: {
    // For child pages, only 'title' is valid
    title: {
      title: [
        { type: 'text', text: { content: 'Child Page Title' } },
      ],
    },
  },
  children: [
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: 'Content...' } }],
      },
    },
  ],
});
```

---

## Retrieve Page

```typescript
const page = await notion.pages.retrieve({
  page_id: 'page-uuid',
});

// Access page data
console.log('ID:', page.id);
console.log('URL:', page.url);
console.log('Created:', page.created_time);
console.log('Updated:', page.last_edited_time);
console.log('Archived:', page.archived);

// Access properties (type depends on property type)
const properties = page.properties;

// Example: Get title
const titleProp = properties['Name'] || properties['title'];
if (titleProp.type === 'title') {
  const title = titleProp.title.map(t => t.plain_text).join('');
  console.log('Title:', title);
}
```

### Retrieve with Specific Properties Only

Use `filter_properties` to retrieve only specific properties (reduces response size):

```typescript
const page = await notion.pages.retrieve({
  page_id: 'page-uuid',
  filter_properties: ['Name', 'Status', 'Due Date'],
});
```

---

## Update Page

### Update Properties

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  properties: {
    Status: {
      select: { name: 'Completed' },
    },
    'Completed Date': {
      date: { start: new Date().toISOString().split('T')[0] },
    },
  },
});
```

### Update Icon and Cover

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  icon: {
    type: 'emoji',
    emoji: '📝',
  },
  cover: {
    type: 'external',
    external: {
      url: 'https://example.com/cover-image.jpg',
    },
  },
});
```

### Clear a Property

Set property value to `null` or empty:

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  properties: {
    'Due Date': {
      date: null, // Clears the date
    },
    Assignee: {
      people: [], // Clears assignees
    },
  },
});
```

---

## Archive/Restore Page

### Archive (Soft Delete)

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  archived: true,
});
```

### Restore from Archive

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  archived: false,
});
```

### Move to Trash

```typescript
await notion.pages.update({
  page_id: 'page-uuid',
  in_trash: true,
});
```

---

## Page Response Structure

```typescript
interface Page {
  object: 'page';
  id: string;
  created_time: string;           // ISO 8601
  last_edited_time: string;       // ISO 8601
  created_by: {
    object: 'user';
    id: string;
  };
  last_edited_by: {
    object: 'user';
    id: string;
  };
  cover: {
    type: 'external' | 'file';
    external?: { url: string };
    file?: { url: string; expiry_time: string };
  } | null;
  icon: {
    type: 'emoji' | 'external' | 'file';
    emoji?: string;
    external?: { url: string };
    file?: { url: string; expiry_time: string };
  } | null;
  parent: {
    type: 'database_id' | 'page_id' | 'workspace';
    database_id?: string;
    page_id?: string;
    workspace?: boolean;
  };
  archived: boolean;
  in_trash: boolean;
  properties: Record<string, PropertyValue>;
  url: string;
  public_url: string | null;
}
```

---

## Page Property Items (for Large Properties)

For properties with many values (relations, people, rich_text), use the property item endpoint:

```typescript
// Get all values for a property (handles pagination)
const propertyItems = await notion.pages.properties.retrieve({
  page_id: 'page-uuid',
  property_id: 'property-id-or-name',
});

// Paginated response for large properties
if (propertyItems.object === 'list') {
  for (const item of propertyItems.results) {
    console.log(item);
  }

  // Get more if available
  if (propertyItems.has_more) {
    const moreItems = await notion.pages.properties.retrieve({
      page_id: 'page-uuid',
      property_id: 'property-id',
      start_cursor: propertyItems.next_cursor!,
    });
  }
}
```

---

## Helper Functions

### Create Page with Validation

```typescript
interface CreatePageInput {
  databaseId: string;
  title: string;
  status?: string;
  priority?: 'Low' | 'Medium' | 'High';
  dueDate?: string;
  assigneeIds?: string[];
  tags?: string[];
  content?: string;
}

async function createPageSafe(input: CreatePageInput) {
  const properties: any = {
    Name: {
      title: [{ type: 'text', text: { content: input.title } }],
    },
  };

  if (input.status) {
    properties.Status = { select: { name: input.status } };
  }

  if (input.priority) {
    properties.Priority = { select: { name: input.priority } };
  }

  if (input.dueDate) {
    properties['Due Date'] = { date: { start: input.dueDate } };
  }

  if (input.assigneeIds?.length) {
    properties.Assignee = {
      people: input.assigneeIds.map(id => ({ id })),
    };
  }

  if (input.tags?.length) {
    properties.Tags = {
      multi_select: input.tags.map(name => ({ name })),
    };
  }

  const children = input.content
    ? [
        {
          type: 'paragraph' as const,
          paragraph: {
            rich_text: [{ type: 'text' as const, text: { content: input.content } }],
          },
        },
      ]
    : undefined;

  return notion.pages.create({
    parent: { database_id: input.databaseId },
    properties,
    children,
  });
}
```

### Extract Page Title

```typescript
function getPageTitle(page: any): string {
  const props = page.properties;

  // Try common title property names
  for (const key of ['Name', 'Title', 'title']) {
    if (props[key]?.type === 'title') {
      return props[key].title.map((t: any) => t.plain_text).join('');
    }
  }

  // Find any title property
  for (const [, value] of Object.entries(props)) {
    if ((value as any).type === 'title') {
      return (value as any).title.map((t: any) => t.plain_text).join('');
    }
  }

  return 'Untitled';
}
```

### Batch Update Pages

```typescript
async function batchUpdateStatus(
  pageIds: string[],
  status: string
) {
  const results = await Promise.allSettled(
    pageIds.map(pageId =>
      notion.pages.update({
        page_id: pageId,
        properties: {
          Status: { select: { name: status } },
        },
      })
    )
  );

  const succeeded = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;

  return { succeeded, failed, total: pageIds.length };
}
```

---

## Common Patterns

### Duplicate a Page

```typescript
async function duplicatePage(sourcePageId: string, newTitle: string) {
  // Get source page
  const sourcePage = await notion.pages.retrieve({ page_id: sourcePageId });

  // Get source blocks
  const blocks = await notion.blocks.children.list({
    block_id: sourcePageId,
    page_size: 100,
  });

  // Create new page with same parent
  const newPage = await notion.pages.create({
    parent: sourcePage.parent,
    properties: {
      ...sourcePage.properties,
      Name: {
        title: [{ type: 'text', text: { content: newTitle } }],
      },
    },
    icon: sourcePage.icon,
    cover: sourcePage.cover,
  });

  // Copy blocks (simplified - doesn't handle nested blocks)
  if (blocks.results.length > 0) {
    await notion.blocks.children.append({
      block_id: newPage.id,
      children: blocks.results.map(block => {
        const { id, ...rest } = block as any;
        return rest;
      }),
    });
  }

  return newPage;
}
```

### Move Page to Different Database

```typescript
async function movePageToDatabase(pageId: string, newDatabaseId: string) {
  // Note: Moving between databases requires creating a new page
  // and optionally deleting/archiving the old one

  const sourcePage = await notion.pages.retrieve({ page_id: pageId });

  // Create in new database (properties must match new schema)
  const newPage = await notion.pages.create({
    parent: { database_id: newDatabaseId },
    properties: sourcePage.properties,
  });

  // Archive old page
  await notion.pages.update({
    page_id: pageId,
    archived: true,
  });

  return newPage;
}
```

---

## Error Handling

```typescript
import { isNotionClientError, APIErrorCode } from '@notionhq/client';

async function safeCreatePage(input: any) {
  try {
    return await notion.pages.create(input);
  } catch (error) {
    if (isNotionClientError(error)) {
      switch (error.code) {
        case APIErrorCode.ObjectNotFound:
          throw new Error('Database not found or not shared with integration');
        case APIErrorCode.ValidationError:
          throw new Error(`Invalid properties: ${error.message}`);
        case APIErrorCode.Unauthorized:
          throw new Error('Integration not authorized');
        case APIErrorCode.RateLimited:
          // Implement retry with backoff
          await new Promise(r => setTimeout(r, 1000));
          return safeCreatePage(input);
        default:
          throw error;
      }
    }
    throw error;
  }
}
```

---

## Unsupported Properties

These properties cannot be set via API (read-only):

- `created_time` - Auto-set by Notion
- `created_by` - Auto-set by Notion
- `last_edited_time` - Auto-set by Notion
- `last_edited_by` - Auto-set by Notion
- `rollup` - Calculated from relations
- `formula` - Calculated from other properties
- `unique_id` - Auto-incrementing ID
