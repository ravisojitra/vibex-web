# Notion Property Types Reference

Complete guide to all property types in Notion databases with formats for reading and writing.

## Property Types Overview

| Property Type | Writable | Description |
|---------------|----------|-------------|
| `title` | Yes | Page title (required) |
| `rich_text` | Yes | Formatted text |
| `number` | Yes | Numeric value |
| `select` | Yes | Single option from list |
| `multi_select` | Yes | Multiple options from list |
| `status` | Yes | Status with groups |
| `date` | Yes | Date or date range |
| `people` | Yes | User references |
| `files` | Yes | File attachments |
| `checkbox` | Yes | Boolean value |
| `url` | Yes | Web URL |
| `email` | Yes | Email address |
| `phone_number` | Yes | Phone number |
| `relation` | Yes | Links to other pages |
| `formula` | **No** | Calculated value |
| `rollup` | **No** | Aggregated relation data |
| `created_time` | **No** | Auto-set timestamp |
| `created_by` | **No** | Auto-set user |
| `last_edited_time` | **No** | Auto-set timestamp |
| `last_edited_by` | **No** | Auto-set user |
| `unique_id` | **No** | Auto-incrementing ID |

---

## Title

Every database page must have exactly one title property.

```typescript
// Write
properties: {
  Name: {
    title: [
      {
        type: 'text',
        text: { content: 'Page Title' },
      },
    ],
  },
}

// With formatting
properties: {
  Name: {
    title: [
      { type: 'text', text: { content: 'Bold ' }, annotations: { bold: true } },
      { type: 'text', text: { content: 'title' } },
    ],
  },
}

// Read
const title = page.properties.Name.title
  .map(t => t.plain_text)
  .join('');
```

---

## Rich Text

Multi-line formatted text.

```typescript
// Write
properties: {
  Description: {
    rich_text: [
      { type: 'text', text: { content: 'Plain text ' } },
      {
        type: 'text',
        text: { content: 'with bold' },
        annotations: { bold: true },
      },
      {
        type: 'text',
        text: { content: ' and a link' },
        link: { url: 'https://example.com' },
      },
    ],
  },
}

// Read
const text = page.properties.Description.rich_text
  .map(t => t.plain_text)
  .join('');
```

**Annotations available:**
- `bold: boolean`
- `italic: boolean`
- `strikethrough: boolean`
- `underline: boolean`
- `code: boolean`
- `color: NotionColor`

---

## Number

Numeric values with optional formatting.

```typescript
// Write
properties: {
  Price: {
    number: 99.99,
  },
  Count: {
    number: 42,
  },
  // Clear value
  Amount: {
    number: null,
  },
}

// Read
const price = page.properties.Price.number; // number | null
```

**Number formats in database schema:**
- `number` - Plain number
- `number_with_commas` - 1,234.56
- `percent` - 50%
- `dollar` - $100.00
- `canadian_dollar`, `euro`, `pound`, `yen`, etc.

---

## Select

Single selection from predefined options.

```typescript
// Write - by name
properties: {
  Status: {
    select: { name: 'In Progress' },
  },
}

// Write - by ID (faster, no name lookup)
properties: {
  Status: {
    select: { id: 'option-uuid' },
  },
}

// Clear value
properties: {
  Status: {
    select: null,
  },
}

// Read
const status = page.properties.Status.select?.name; // string | undefined
const statusId = page.properties.Status.select?.id;
const statusColor = page.properties.Status.select?.color;
```

---

## Multi-Select

Multiple selections from predefined options.

```typescript
// Write
properties: {
  Tags: {
    multi_select: [
      { name: 'Frontend' },
      { name: 'React' },
      { name: 'TypeScript' },
    ],
  },
}

// Write - by ID
properties: {
  Tags: {
    multi_select: [
      { id: 'option-1-uuid' },
      { id: 'option-2-uuid' },
    ],
  },
}

// Clear all selections
properties: {
  Tags: {
    multi_select: [],
  },
}

// Read
const tags = page.properties.Tags.multi_select.map(t => t.name);
```

---

## Status

Similar to select but with status groups (To-do, In progress, Complete).

```typescript
// Write
properties: {
  Status: {
    status: { name: 'In Progress' },
  },
}

// Read
const status = page.properties.Status.status?.name;
const group = page.properties.Status.status?.group; // 'to-do' | 'in_progress' | 'complete'
```

---

## Date

Single date or date range with optional time.

```typescript
// Write - single date
properties: {
  'Due Date': {
    date: {
      start: '2025-01-15',
    },
  },
}

// Write - date with time
properties: {
  'Due Date': {
    date: {
      start: '2025-01-15T14:00:00.000Z',
      time_zone: 'America/New_York',
    },
  },
}

// Write - date range
properties: {
  'Event Period': {
    date: {
      start: '2025-01-15',
      end: '2025-01-20',
    },
  },
}

// Clear value
properties: {
  'Due Date': {
    date: null,
  },
}

// Read
const dueDate = page.properties['Due Date'].date?.start; // ISO string
const endDate = page.properties['Due Date'].date?.end; // ISO string or undefined
```

---

## People

References to Notion users.

```typescript
// Write
properties: {
  Assignee: {
    people: [
      { id: 'user-uuid-1' },
      { id: 'user-uuid-2' },
    ],
  },
}

// Clear assignees
properties: {
  Assignee: {
    people: [],
  },
}

// Read
const assignees = page.properties.Assignee.people.map(p => ({
  id: p.id,
  name: p.name,
  email: p.person?.email,
  avatarUrl: p.avatar_url,
}));
```

**Note:** Can only assign users who have access to the page.

---

## Files

File attachments (external URLs or Notion-hosted).

```typescript
// Write - external files
properties: {
  Attachments: {
    files: [
      {
        type: 'external',
        name: 'Document.pdf',
        external: {
          url: 'https://example.com/document.pdf',
        },
      },
    ],
  },
}

// Clear files
properties: {
  Attachments: {
    files: [],
  },
}

// Read
const files = page.properties.Attachments.files.map(f => ({
  name: f.name,
  url: f.type === 'external' ? f.external.url : f.file.url,
  // Notion-hosted files have expiring URLs
  expiryTime: f.type === 'file' ? f.file.expiry_time : undefined,
}));
```

**Note:** Cannot upload files directly via API. Use external URLs or upload through Notion UI.

---

## Checkbox

Boolean true/false value.

```typescript
// Write
properties: {
  'Is Complete': {
    checkbox: true,
  },
  'Is Archived': {
    checkbox: false,
  },
}

// Read
const isComplete = page.properties['Is Complete'].checkbox; // boolean
```

---

## URL

Web URL string.

```typescript
// Write
properties: {
  Website: {
    url: 'https://example.com',
  },
  // Clear value
  'Old Link': {
    url: null,
  },
}

// Read
const website = page.properties.Website.url; // string | null
```

---

## Email

Email address string.

```typescript
// Write
properties: {
  'Contact Email': {
    email: 'contact@example.com',
  },
}

// Read
const email = page.properties['Contact Email'].email; // string | null
```

---

## Phone Number

Phone number string (any format).

```typescript
// Write
properties: {
  Phone: {
    phone_number: '+1 (555) 123-4567',
  },
}

// Read
const phone = page.properties.Phone.phone_number; // string | null
```

---

## Relation

Links to pages in another database.

```typescript
// Write
properties: {
  'Related Tasks': {
    relation: [
      { id: 'page-uuid-1' },
      { id: 'page-uuid-2' },
    ],
  },
}

// Clear relations
properties: {
  'Related Tasks': {
    relation: [],
  },
}

// Read (may be paginated for > 25 relations)
const relatedIds = page.properties['Related Tasks'].relation.map(r => r.id);
const hasMore = page.properties['Related Tasks'].has_more; // boolean

// For full list, use property item endpoint
if (hasMore) {
  const allRelations = await notion.pages.properties.retrieve({
    page_id: page.id,
    property_id: 'Related Tasks',
  });
}
```

---

## Formula (Read-Only)

Calculated values based on other properties.

```typescript
// Read - result type depends on formula
const formula = page.properties.Computed.formula;

switch (formula.type) {
  case 'string':
    console.log(formula.string);
    break;
  case 'number':
    console.log(formula.number);
    break;
  case 'boolean':
    console.log(formula.boolean);
    break;
  case 'date':
    console.log(formula.date?.start, formula.date?.end);
    break;
}
```

---

## Rollup (Read-Only)

Aggregated data from related pages.

```typescript
// Read - result type depends on rollup function
const rollup = page.properties.Total.rollup;

switch (rollup.type) {
  case 'number':
    console.log(rollup.number); // sum, average, count, etc.
    break;
  case 'date':
    console.log(rollup.date?.start);
    break;
  case 'array':
    // For show_original, unique_values
    for (const item of rollup.array) {
      console.log(item);
    }
    break;
}
```

---

## Created Time (Read-Only)

```typescript
// Read
const createdAt = page.properties['Created Time'].created_time; // ISO 8601 string
```

---

## Created By (Read-Only)

```typescript
// Read
const createdBy = page.properties['Created By'].created_by;
console.log(createdBy.id, createdBy.name);
```

---

## Last Edited Time (Read-Only)

```typescript
// Read
const editedAt = page.properties['Last Edited'].last_edited_time; // ISO 8601 string
```

---

## Last Edited By (Read-Only)

```typescript
// Read
const editedBy = page.properties['Last Edited By'].last_edited_by;
console.log(editedBy.id, editedBy.name);
```

---

## Unique ID (Read-Only)

Auto-incrementing identifier with optional prefix.

```typescript
// Read
const uniqueId = page.properties.ID.unique_id;
console.log(uniqueId.prefix, uniqueId.number); // e.g., "TASK", 42
// Full ID: "TASK-42"
```

---

## Property Value Types Reference

```typescript
type PropertyValue =
  | { type: 'title'; title: RichTextObject[]; id: string }
  | { type: 'rich_text'; rich_text: RichTextObject[]; id: string }
  | { type: 'number'; number: number | null; id: string }
  | { type: 'select'; select: SelectOption | null; id: string }
  | { type: 'multi_select'; multi_select: SelectOption[]; id: string }
  | { type: 'status'; status: StatusOption | null; id: string }
  | { type: 'date'; date: DateValue | null; id: string }
  | { type: 'people'; people: User[]; id: string }
  | { type: 'files'; files: FileObject[]; id: string }
  | { type: 'checkbox'; checkbox: boolean; id: string }
  | { type: 'url'; url: string | null; id: string }
  | { type: 'email'; email: string | null; id: string }
  | { type: 'phone_number'; phone_number: string | null; id: string }
  | { type: 'relation'; relation: { id: string }[]; has_more: boolean; id: string }
  | { type: 'formula'; formula: FormulaValue; id: string }
  | { type: 'rollup'; rollup: RollupValue; id: string }
  | { type: 'created_time'; created_time: string; id: string }
  | { type: 'created_by'; created_by: User; id: string }
  | { type: 'last_edited_time'; last_edited_time: string; id: string }
  | { type: 'last_edited_by'; last_edited_by: User; id: string }
  | { type: 'unique_id'; unique_id: { prefix: string | null; number: number }; id: string };

interface SelectOption {
  id: string;
  name: string;
  color: string;
}

interface StatusOption {
  id: string;
  name: string;
  color: string;
  group: 'to-do' | 'in_progress' | 'complete';
}

interface DateValue {
  start: string;
  end?: string | null;
  time_zone?: string | null;
}
```

---

## Helper Functions

### Build Properties Object

```typescript
interface PropertyInput {
  title?: string;
  status?: string;
  priority?: string;
  tags?: string[];
  dueDate?: string;
  assignees?: string[];
  url?: string;
  isComplete?: boolean;
  description?: string;
  relations?: string[];
}

function buildProperties(input: PropertyInput): Record<string, any> {
  const props: Record<string, any> = {};

  if (input.title !== undefined) {
    props.Name = {
      title: [{ type: 'text', text: { content: input.title } }],
    };
  }

  if (input.status !== undefined) {
    props.Status = { select: { name: input.status } };
  }

  if (input.priority !== undefined) {
    props.Priority = { select: { name: input.priority } };
  }

  if (input.tags !== undefined) {
    props.Tags = {
      multi_select: input.tags.map(name => ({ name })),
    };
  }

  if (input.dueDate !== undefined) {
    props['Due Date'] = {
      date: input.dueDate ? { start: input.dueDate } : null,
    };
  }

  if (input.assignees !== undefined) {
    props.Assignee = {
      people: input.assignees.map(id => ({ id })),
    };
  }

  if (input.url !== undefined) {
    props.URL = { url: input.url || null };
  }

  if (input.isComplete !== undefined) {
    props['Is Complete'] = { checkbox: input.isComplete };
  }

  if (input.description !== undefined) {
    props.Description = {
      rich_text: [{ type: 'text', text: { content: input.description } }],
    };
  }

  if (input.relations !== undefined) {
    props['Related Items'] = {
      relation: input.relations.map(id => ({ id })),
    };
  }

  return props;
}
```

### Parse Properties

```typescript
function parsePageProperties(page: any): Record<string, any> {
  const parsed: Record<string, any> = {};
  const props = page.properties;

  for (const [key, value] of Object.entries(props) as [string, any][]) {
    switch (value.type) {
      case 'title':
        parsed[key] = value.title.map((t: any) => t.plain_text).join('');
        break;
      case 'rich_text':
        parsed[key] = value.rich_text.map((t: any) => t.plain_text).join('');
        break;
      case 'number':
        parsed[key] = value.number;
        break;
      case 'select':
        parsed[key] = value.select?.name || null;
        break;
      case 'multi_select':
        parsed[key] = value.multi_select.map((s: any) => s.name);
        break;
      case 'status':
        parsed[key] = value.status?.name || null;
        break;
      case 'date':
        parsed[key] = value.date?.start || null;
        break;
      case 'people':
        parsed[key] = value.people.map((p: any) => ({
          id: p.id,
          name: p.name,
        }));
        break;
      case 'files':
        parsed[key] = value.files.map((f: any) => ({
          name: f.name,
          url: f.type === 'external' ? f.external.url : f.file.url,
        }));
        break;
      case 'checkbox':
        parsed[key] = value.checkbox;
        break;
      case 'url':
        parsed[key] = value.url;
        break;
      case 'email':
        parsed[key] = value.email;
        break;
      case 'phone_number':
        parsed[key] = value.phone_number;
        break;
      case 'relation':
        parsed[key] = value.relation.map((r: any) => r.id);
        break;
      case 'formula':
        parsed[key] = value.formula[value.formula.type];
        break;
      case 'rollup':
        if (value.rollup.type === 'array') {
          parsed[key] = value.rollup.array;
        } else {
          parsed[key] = value.rollup[value.rollup.type];
        }
        break;
      case 'created_time':
      case 'last_edited_time':
        parsed[key] = value[value.type];
        break;
      case 'created_by':
      case 'last_edited_by':
        parsed[key] = value[value.type].name;
        break;
      case 'unique_id':
        const uid = value.unique_id;
        parsed[key] = uid.prefix ? `${uid.prefix}-${uid.number}` : uid.number;
        break;
      default:
        parsed[key] = value;
    }
  }

  return parsed;
}
```

---

## Common Patterns

### Get All Select Options from Database

```typescript
async function getSelectOptions(
  databaseId: string,
  propertyName: string
): Promise<string[]> {
  const db = await notion.databases.retrieve({ database_id: databaseId });
  const prop = db.properties[propertyName];

  if (prop.type === 'select') {
    return prop.select.options.map(o => o.name);
  }
  if (prop.type === 'multi_select') {
    return prop.multi_select.options.map(o => o.name);
  }
  if (prop.type === 'status') {
    return prop.status.options.map(o => o.name);
  }

  return [];
}
```

### Validate Property Value

```typescript
async function validateProperty(
  databaseId: string,
  propertyName: string,
  value: string
): Promise<boolean> {
  const options = await getSelectOptions(databaseId, propertyName);
  return options.includes(value);
}
```
