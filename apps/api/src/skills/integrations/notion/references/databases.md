# Notion Databases Reference

Comprehensive guide to querying, creating, and managing databases in Notion.

## Query Database

The most common operation - retrieve pages from a database with filters and sorts.

### Basic Query

```typescript
import { notion } from '@/lib/notion';

const response = await notion.databases.query({
  database_id: 'your-database-id',
});

// Access results
for (const page of response.results) {
  console.log(page.id, page.properties);
}

// Check for more pages
if (response.has_more) {
  const nextPage = await notion.databases.query({
    database_id: 'your-database-id',
    start_cursor: response.next_cursor!,
  });
}
```

### With Filters

```typescript
const response = await notion.databases.query({
  database_id: 'database-id',
  filter: {
    property: 'Status',
    select: {
      equals: 'In Progress',
    },
  },
});
```

### With Sorts

```typescript
const response = await notion.databases.query({
  database_id: 'database-id',
  sorts: [
    {
      property: 'Priority',
      direction: 'ascending',
    },
    {
      property: 'Created',
      direction: 'descending',
    },
  ],
});
```

### With Pagination

```typescript
const response = await notion.databases.query({
  database_id: 'database-id',
  page_size: 50, // Max 100
  start_cursor: 'cursor-from-previous-response',
});
```

---

## Filter Syntax

### Single Property Filters

```typescript
// Text/Title contains
filter: {
  property: 'Name',
  title: { contains: 'meeting' },
}

// Rich text equals
filter: {
  property: 'Description',
  rich_text: { equals: 'exact text' },
}

// Number comparisons
filter: {
  property: 'Price',
  number: { greater_than: 100 },
}
// Options: equals, does_not_equal, greater_than, less_than,
//          greater_than_or_equal_to, less_than_or_equal_to, is_empty, is_not_empty

// Checkbox
filter: {
  property: 'Completed',
  checkbox: { equals: true },
}

// Select
filter: {
  property: 'Status',
  select: { equals: 'Done' },
}
// Options: equals, does_not_equal, is_empty, is_not_empty

// Multi-select
filter: {
  property: 'Tags',
  multi_select: { contains: 'Engineering' },
}
// Options: contains, does_not_contain, is_empty, is_not_empty

// Date
filter: {
  property: 'Due Date',
  date: { on_or_after: '2025-01-01' },
}
// Options: equals, before, after, on_or_before, on_or_after,
//          is_empty, is_not_empty, past_week, past_month, past_year,
//          next_week, next_month, next_year, this_week

// People
filter: {
  property: 'Assignee',
  people: { contains: 'user-uuid' },
}
// Options: contains, does_not_contain, is_empty, is_not_empty

// Relation
filter: {
  property: 'Project',
  relation: { contains: 'page-uuid' },
}
// Options: contains, does_not_contain, is_empty, is_not_empty

// Status
filter: {
  property: 'Status',
  status: { equals: 'In Progress' },
}

// URL
filter: {
  property: 'Website',
  url: { contains: 'github.com' },
}
// Options: equals, does_not_equal, contains, does_not_contain, starts_with, ends_with, is_empty, is_not_empty

// Email
filter: {
  property: 'Email',
  email: { contains: '@company.com' },
}

// Phone
filter: {
  property: 'Phone',
  phone_number: { is_not_empty: true },
}

// Files
filter: {
  property: 'Attachments',
  files: { is_not_empty: true },
}

// Formula (depends on result type)
filter: {
  property: 'Computed',
  formula: {
    number: { greater_than: 10 },
  },
}
// or formula: { string: {...} }, formula: { checkbox: {...} }, formula: { date: {...} }

// Rollup (depends on result type)
filter: {
  property: 'Total',
  rollup: {
    number: { greater_than: 100 },
  },
}
// or rollup: { any: {...} }, rollup: { every: {...} }, rollup: { none: {...} }
```

### Compound Filters (AND/OR)

```typescript
// AND filter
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
}

// OR filter
filter: {
  or: [
    {
      property: 'Status',
      select: { equals: 'Done' },
    },
    {
      property: 'Status',
      select: { equals: 'Archived' },
    },
  ],
}

// Nested compound filters
filter: {
  and: [
    {
      property: 'Status',
      select: { does_not_equal: 'Archived' },
    },
    {
      or: [
        {
          property: 'Priority',
          select: { equals: 'High' },
        },
        {
          property: 'Due Date',
          date: { on_or_before: '2025-01-31' },
        },
      ],
    },
  ],
}
```

### Timestamp Filters

Filter by Notion's built-in timestamps:

```typescript
// Pages created in last week
filter: {
  timestamp: 'created_time',
  created_time: { past_week: {} },
}

// Pages edited today
filter: {
  timestamp: 'last_edited_time',
  last_edited_time: {
    on_or_after: new Date().toISOString().split('T')[0],
  },
}
```

---

## Sort Options

### By Property

```typescript
sorts: [
  {
    property: 'Priority',
    direction: 'ascending', // or 'descending'
  },
]
```

### By Timestamp

```typescript
sorts: [
  {
    timestamp: 'created_time',
    direction: 'descending',
  },
]
// or timestamp: 'last_edited_time'
```

### Multiple Sorts

Earlier sorts take precedence:

```typescript
sorts: [
  { property: 'Status', direction: 'ascending' },
  { property: 'Priority', direction: 'descending' },
  { timestamp: 'created_time', direction: 'descending' },
]
```

---

## Retrieve Database Schema

Get the database structure and property definitions:

```typescript
const database = await notion.databases.retrieve({
  database_id: 'database-id',
});

console.log('Title:', database.title[0]?.plain_text);
console.log('Description:', database.description[0]?.plain_text);
console.log('Properties:', Object.keys(database.properties));

// Inspect each property
for (const [name, prop] of Object.entries(database.properties)) {
  console.log(`${name}: ${prop.type}`);

  if (prop.type === 'select' && prop.select) {
    console.log('  Options:', prop.select.options.map(o => o.name));
  }

  if (prop.type === 'multi_select' && prop.multi_select) {
    console.log('  Options:', prop.multi_select.options.map(o => o.name));
  }
}
```

---

## Create Database

```typescript
const database = await notion.databases.create({
  parent: { page_id: 'parent-page-id' },
  title: [
    { type: 'text', text: { content: 'Project Tracker' } },
  ],
  properties: {
    // Title property (required)
    Name: {
      title: {},
    },
    // Select property
    Status: {
      select: {
        options: [
          { name: 'Not Started', color: 'gray' },
          { name: 'In Progress', color: 'blue' },
          { name: 'Done', color: 'green' },
        ],
      },
    },
    // Multi-select property
    Tags: {
      multi_select: {
        options: [
          { name: 'Frontend', color: 'purple' },
          { name: 'Backend', color: 'yellow' },
          { name: 'Bug', color: 'red' },
        ],
      },
    },
    // Date property
    'Due Date': {
      date: {},
    },
    // Number property
    Estimate: {
      number: {
        format: 'number', // or 'percent', 'dollar', etc.
      },
    },
    // Checkbox property
    Urgent: {
      checkbox: {},
    },
    // URL property
    'Spec Link': {
      url: {},
    },
    // Email property
    'Contact Email': {
      email: {},
    },
    // People property
    Assignee: {
      people: {},
    },
    // Rich text property
    Description: {
      rich_text: {},
    },
    // Relation property
    'Related Projects': {
      relation: {
        database_id: 'other-database-id',
        single_property: {}, // or dual_property for two-way
      },
    },
  },
});
```

---

## Update Database

### Update Properties

```typescript
await notion.databases.update({
  database_id: 'database-id',
  properties: {
    // Add new property
    'New Field': {
      rich_text: {},
    },
    // Update select options
    Status: {
      select: {
        options: [
          { name: 'Not Started', color: 'gray' },
          { name: 'In Progress', color: 'blue' },
          { name: 'In Review', color: 'yellow' },
          { name: 'Done', color: 'green' },
        ],
      },
    },
  },
});
```

### Update Title and Description

```typescript
await notion.databases.update({
  database_id: 'database-id',
  title: [
    { type: 'text', text: { content: 'Updated Title' } },
  ],
  description: [
    { type: 'text', text: { content: 'New description for the database' } },
  ],
});
```

### Remove a Property

```typescript
await notion.databases.update({
  database_id: 'database-id',
  properties: {
    'Property to Remove': null,
  },
});
```

---

## Database Response Structure

```typescript
interface Database {
  object: 'database';
  id: string;
  created_time: string;
  last_edited_time: string;
  created_by: { object: 'user'; id: string };
  last_edited_by: { object: 'user'; id: string };
  title: RichTextObject[];
  description: RichTextObject[];
  icon: IconObject | null;
  cover: CoverObject | null;
  properties: Record<string, PropertySchema>;
  parent: {
    type: 'page_id' | 'workspace';
    page_id?: string;
  };
  url: string;
  public_url: string | null;
  archived: boolean;
  is_inline: boolean;
}

interface QueryResponse {
  object: 'list';
  results: Page[];
  next_cursor: string | null;
  has_more: boolean;
  type: 'page_or_database';
}
```

---

## Pagination Helpers

### Query All Pages

```typescript
async function queryAllPages(
  databaseId: string,
  filter?: any,
  sorts?: any[]
) {
  const allPages: any[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.databases.query({
      database_id: databaseId,
      filter,
      sorts,
      start_cursor: cursor,
      page_size: 100, // Max allowed
    });

    allPages.push(...response.results);

    cursor = response.has_more ? response.next_cursor! : undefined;
  } while (cursor);

  return allPages;
}

// Usage
const allTasks = await queryAllPages('database-id', {
  property: 'Status',
  select: { does_not_equal: 'Archived' },
});
```

### Streaming/Generator Pattern

```typescript
async function* queryPagesIterator(
  databaseId: string,
  filter?: any
) {
  let cursor: string | undefined;

  do {
    const response = await notion.databases.query({
      database_id: databaseId,
      filter,
      start_cursor: cursor,
      page_size: 100,
    });

    for (const page of response.results) {
      yield page;
    }

    cursor = response.has_more ? response.next_cursor! : undefined;
  } while (cursor);
}

// Usage
for await (const page of queryPagesIterator('database-id')) {
  console.log(page.id);
}
```

---

## Common Query Patterns

### Filter by Current User

```typescript
// Get current user first
const me = await notion.users.me({});

const myTasks = await notion.databases.query({
  database_id: 'tasks-db-id',
  filter: {
    property: 'Assignee',
    people: { contains: me.id },
  },
});
```

### Get Overdue Items

```typescript
const today = new Date().toISOString().split('T')[0];

const overdue = await notion.databases.query({
  database_id: 'tasks-db-id',
  filter: {
    and: [
      {
        property: 'Due Date',
        date: { before: today },
      },
      {
        property: 'Status',
        select: { does_not_equal: 'Done' },
      },
    ],
  },
});
```

### Get Items Due This Week

```typescript
const thisWeekItems = await notion.databases.query({
  database_id: 'tasks-db-id',
  filter: {
    property: 'Due Date',
    date: { this_week: {} },
  },
});
```

### Search Within Database

```typescript
// Note: For text search, use filter with contains
const searchResults = await notion.databases.query({
  database_id: 'database-id',
  filter: {
    or: [
      {
        property: 'Name',
        title: { contains: 'search term' },
      },
      {
        property: 'Description',
        rich_text: { contains: 'search term' },
      },
    ],
  },
});
```

### Get Database Statistics

```typescript
async function getDatabaseStats(databaseId: string) {
  const allPages = await queryAllPages(databaseId);

  // Count by status
  const statusCounts: Record<string, number> = {};
  for (const page of allPages) {
    const status = page.properties.Status?.select?.name || 'No Status';
    statusCounts[status] = (statusCounts[status] || 0) + 1;
  }

  return {
    total: allPages.length,
    byStatus: statusCounts,
  };
}
```

---

## Filtering by Specific Properties

Use `filter_properties` to reduce response payload:

```typescript
const response = await notion.databases.query({
  database_id: 'database-id',
  filter_properties: ['Name', 'Status', 'Due Date'],
  // Only these properties will be included in results
});
```

---

## Error Handling

```typescript
import { isNotionClientError, APIErrorCode } from '@notionhq/client';

async function safeQuery(databaseId: string, filter?: any) {
  try {
    return await notion.databases.query({
      database_id: databaseId,
      filter,
    });
  } catch (error) {
    if (isNotionClientError(error)) {
      switch (error.code) {
        case APIErrorCode.ObjectNotFound:
          throw new Error('Database not found or not shared with integration');
        case APIErrorCode.ValidationError:
          throw new Error(`Invalid filter: ${error.message}`);
        case APIErrorCode.RateLimited:
          await new Promise(r => setTimeout(r, 1000));
          return safeQuery(databaseId, filter);
        default:
          throw error;
      }
    }
    throw error;
  }
}
```

---

## Rate Limiting Best Practices

```typescript
// Implement retry with exponential backoff
async function queryWithRetry(
  databaseId: string,
  options: any,
  maxRetries = 3
) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await notion.databases.query({
        database_id: databaseId,
        ...options,
      });
    } catch (error: any) {
      if (error.code === 'rate_limited' && attempt < maxRetries - 1) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      throw error;
    }
  }
}
```
