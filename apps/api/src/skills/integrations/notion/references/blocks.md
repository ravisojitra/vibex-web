# Notion Blocks Reference

Comprehensive guide to working with content blocks in Notion pages.

## Block Types Overview

Notion content is organized as blocks. Each block has a type and type-specific properties.

### Text Blocks
- `paragraph` - Regular text
- `heading_1`, `heading_2`, `heading_3` - Headings
- `quote` - Quoted text
- `callout` - Highlighted box with icon

### List Blocks
- `bulleted_list_item` - Bullet point
- `numbered_list_item` - Numbered item
- `to_do` - Checkbox item
- `toggle` - Collapsible content

### Media Blocks
- `image` - Image embed
- `video` - Video embed
- `file` - File attachment
- `pdf` - PDF embed
- `bookmark` - URL preview
- `embed` - Generic embed

### Code Blocks
- `code` - Code with syntax highlighting

### Structural Blocks
- `divider` - Horizontal line
- `table_of_contents` - Auto-generated TOC
- `breadcrumb` - Page breadcrumb
- `column_list` - Column container
- `column` - Individual column

### Special Blocks
- `child_page` - Nested page
- `child_database` - Inline database
- `synced_block` - Synced content
- `template` - Template button
- `link_to_page` - Page link

---

## Append Blocks

Add content blocks to a page or block.

### Basic Append

```typescript
import { notion } from '@/lib/notion';

await notion.blocks.children.append({
  block_id: 'page-id-or-block-id',
  children: [
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Hello world!' } },
        ],
      },
    },
  ],
});
```

### Multiple Block Types

```typescript
await notion.blocks.children.append({
  block_id: 'page-id',
  children: [
    // Heading
    {
      type: 'heading_1',
      heading_1: {
        rich_text: [{ type: 'text', text: { content: 'Main Title' } }],
      },
    },
    // Paragraph with formatting
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'This is ' } },
          {
            type: 'text',
            text: { content: 'bold' },
            annotations: { bold: true },
          },
          { type: 'text', text: { content: ' and ' } },
          {
            type: 'text',
            text: { content: 'italic' },
            annotations: { italic: true },
          },
          { type: 'text', text: { content: ' text.' } },
        ],
      },
    },
    // Bulleted list
    {
      type: 'bulleted_list_item',
      bulleted_list_item: {
        rich_text: [{ type: 'text', text: { content: 'First item' } }],
      },
    },
    {
      type: 'bulleted_list_item',
      bulleted_list_item: {
        rich_text: [{ type: 'text', text: { content: 'Second item' } }],
      },
    },
    // To-do list
    {
      type: 'to_do',
      to_do: {
        rich_text: [{ type: 'text', text: { content: 'Unchecked task' } }],
        checked: false,
      },
    },
    {
      type: 'to_do',
      to_do: {
        rich_text: [{ type: 'text', text: { content: 'Completed task' } }],
        checked: true,
      },
    },
    // Code block
    {
      type: 'code',
      code: {
        rich_text: [
          {
            type: 'text',
            text: { content: 'console.log("Hello");' },
          },
        ],
        language: 'typescript',
      },
    },
    // Quote
    {
      type: 'quote',
      quote: {
        rich_text: [{ type: 'text', text: { content: 'A wise quote' } }],
      },
    },
    // Divider
    {
      type: 'divider',
      divider: {},
    },
    // Callout with emoji
    {
      type: 'callout',
      callout: {
        rich_text: [{ type: 'text', text: { content: 'Important note!' } }],
        icon: { type: 'emoji', emoji: '💡' },
        color: 'yellow_background',
      },
    },
  ],
});
```

### Insert After Specific Block

```typescript
await notion.blocks.children.append({
  block_id: 'page-id',
  after: 'specific-block-id', // Insert after this block
  children: [
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: 'Inserted content' } }],
      },
    },
  ],
});
```

---

## Rich Text Format

Rich text is used in most blocks for formatted content.

```typescript
interface RichText {
  type: 'text' | 'mention' | 'equation';
  text?: {
    content: string;
    link?: { url: string } | null;
  };
  mention?: {
    type: 'user' | 'page' | 'database' | 'date';
    user?: { id: string };
    page?: { id: string };
    database?: { id: string };
    date?: { start: string; end?: string };
  };
  equation?: {
    expression: string;
  };
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
    code?: boolean;
    color?: NotionColor;
  };
  plain_text?: string; // Read-only
  href?: string | null; // Read-only
}

type NotionColor =
  | 'default' | 'gray' | 'brown' | 'orange' | 'yellow'
  | 'green' | 'blue' | 'purple' | 'pink' | 'red'
  | 'gray_background' | 'brown_background' | 'orange_background'
  | 'yellow_background' | 'green_background' | 'blue_background'
  | 'purple_background' | 'pink_background' | 'red_background';
```

### Examples

```typescript
// Plain text
{ type: 'text', text: { content: 'Hello' } }

// Bold text
{
  type: 'text',
  text: { content: 'Important' },
  annotations: { bold: true },
}

// Colored text
{
  type: 'text',
  text: { content: 'Warning' },
  annotations: { color: 'red' },
}

// Link
{
  type: 'text',
  text: {
    content: 'Click here',
    link: { url: 'https://example.com' },
  },
}

// Inline code
{
  type: 'text',
  text: { content: 'const x = 1' },
  annotations: { code: true },
}

// User mention
{
  type: 'mention',
  mention: {
    type: 'user',
    user: { id: 'user-uuid' },
  },
}

// Page mention
{
  type: 'mention',
  mention: {
    type: 'page',
    page: { id: 'page-uuid' },
  },
}

// Date mention
{
  type: 'mention',
  mention: {
    type: 'date',
    date: { start: '2025-01-15' },
  },
}

// Equation (LaTeX)
{
  type: 'equation',
  equation: { expression: 'E = mc^2' },
}
```

---

## Block Type Details

### Headings

```typescript
// Heading 1
{
  type: 'heading_1',
  heading_1: {
    rich_text: [{ type: 'text', text: { content: 'Large Heading' } }],
    is_toggleable: false, // Optional: make it collapsible
    color: 'default',
  },
}

// Heading 2
{
  type: 'heading_2',
  heading_2: {
    rich_text: [{ type: 'text', text: { content: 'Medium Heading' } }],
  },
}

// Heading 3
{
  type: 'heading_3',
  heading_3: {
    rich_text: [{ type: 'text', text: { content: 'Small Heading' } }],
  },
}
```

### Code Block

```typescript
{
  type: 'code',
  code: {
    rich_text: [
      {
        type: 'text',
        text: {
          content: `function hello() {
  console.log("Hello, world!");
}`,
        },
      },
    ],
    language: 'typescript', // See supported languages below
    caption: [
      { type: 'text', text: { content: 'Example function' } },
    ],
  },
}
```

**Supported languages**: `abap`, `arduino`, `bash`, `basic`, `c`, `clojure`, `coffeescript`, `cpp`, `csharp`, `css`, `dart`, `diff`, `docker`, `elixir`, `elm`, `erlang`, `flow`, `fortran`, `fsharp`, `gherkin`, `glsl`, `go`, `graphql`, `groovy`, `haskell`, `html`, `java`, `javascript`, `json`, `julia`, `kotlin`, `latex`, `less`, `lisp`, `livescript`, `lua`, `makefile`, `markdown`, `markup`, `matlab`, `mermaid`, `nix`, `objective-c`, `ocaml`, `pascal`, `perl`, `php`, `plain text`, `powershell`, `prolog`, `protobuf`, `python`, `r`, `reason`, `ruby`, `rust`, `sass`, `scala`, `scheme`, `scss`, `shell`, `sql`, `swift`, `typescript`, `vb.net`, `verilog`, `vhdl`, `visual basic`, `webassembly`, `xml`, `yaml`, `java/c/c++/c#`

### Callout

```typescript
{
  type: 'callout',
  callout: {
    rich_text: [
      { type: 'text', text: { content: 'This is a callout' } },
    ],
    icon: {
      type: 'emoji',
      emoji: '💡', // or type: 'external', external: { url: '...' }
    },
    color: 'blue_background',
  },
}
```

### Toggle

```typescript
{
  type: 'toggle',
  toggle: {
    rich_text: [
      { type: 'text', text: { content: 'Click to expand' } },
    ],
    // Children are added separately after creation
  },
}
```

### Image

```typescript
// External image
{
  type: 'image',
  image: {
    type: 'external',
    external: {
      url: 'https://example.com/image.png',
    },
    caption: [
      { type: 'text', text: { content: 'Image caption' } },
    ],
  },
}
```

### Bookmark

```typescript
{
  type: 'bookmark',
  bookmark: {
    url: 'https://example.com',
    caption: [
      { type: 'text', text: { content: 'Link description' } },
    ],
  },
}
```

### Embed

```typescript
{
  type: 'embed',
  embed: {
    url: 'https://twitter.com/user/status/123456',
  },
}
```

### Table

```typescript
// First create the table
{
  type: 'table',
  table: {
    table_width: 3,
    has_column_header: true,
    has_row_header: false,
    // Children (rows) added separately
  },
}

// Then append rows
await notion.blocks.children.append({
  block_id: 'table-block-id',
  children: [
    {
      type: 'table_row',
      table_row: {
        cells: [
          [{ type: 'text', text: { content: 'Header 1' } }],
          [{ type: 'text', text: { content: 'Header 2' } }],
          [{ type: 'text', text: { content: 'Header 3' } }],
        ],
      },
    },
    {
      type: 'table_row',
      table_row: {
        cells: [
          [{ type: 'text', text: { content: 'Cell 1' } }],
          [{ type: 'text', text: { content: 'Cell 2' } }],
          [{ type: 'text', text: { content: 'Cell 3' } }],
        ],
      },
    },
  ],
});
```

### Columns

```typescript
{
  type: 'column_list',
  column_list: {
    // Children are column blocks, added separately
  },
}

// After creating column_list, add columns
await notion.blocks.children.append({
  block_id: 'column-list-id',
  children: [
    {
      type: 'column',
      column: {},
    },
    {
      type: 'column',
      column: {},
    },
  ],
});

// Then add content to each column
await notion.blocks.children.append({
  block_id: 'column-1-id',
  children: [
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: 'Left column' } }],
      },
    },
  ],
});
```

---

## Retrieve Block Children

```typescript
const response = await notion.blocks.children.list({
  block_id: 'page-id-or-block-id',
  page_size: 100, // Max 100
});

for (const block of response.results) {
  console.log(block.type, block.id);

  // Check if block has children
  if (block.has_children) {
    const children = await notion.blocks.children.list({
      block_id: block.id,
    });
    // Process children
  }
}

// Handle pagination
if (response.has_more) {
  const nextPage = await notion.blocks.children.list({
    block_id: 'page-id',
    start_cursor: response.next_cursor!,
  });
}
```

### Get All Blocks Recursively

```typescript
async function getAllBlocks(blockId: string): Promise<any[]> {
  const blocks: any[] = [];
  let cursor: string | undefined;

  do {
    const response = await notion.blocks.children.list({
      block_id: blockId,
      start_cursor: cursor,
      page_size: 100,
    });

    for (const block of response.results) {
      blocks.push(block);

      // Recursively get children
      if ((block as any).has_children) {
        const children = await getAllBlocks(block.id);
        (block as any).children = children;
      }
    }

    cursor = response.has_more ? response.next_cursor! : undefined;
  } while (cursor);

  return blocks;
}
```

---

## Update Block

```typescript
// Update paragraph content
await notion.blocks.update({
  block_id: 'block-id',
  paragraph: {
    rich_text: [
      { type: 'text', text: { content: 'Updated content' } },
    ],
  },
});

// Update to-do status
await notion.blocks.update({
  block_id: 'todo-block-id',
  to_do: {
    rich_text: [{ type: 'text', text: { content: 'Task text' } }],
    checked: true,
  },
});

// Archive a block
await notion.blocks.update({
  block_id: 'block-id',
  archived: true,
});
```

---

## Delete Block

```typescript
await notion.blocks.delete({
  block_id: 'block-id',
});
```

---

## Retrieve Single Block

```typescript
const block = await notion.blocks.retrieve({
  block_id: 'block-id',
});

console.log(block.type);
console.log(block.created_time);
console.log(block.has_children);
```

---

## Block Response Structure

```typescript
interface Block {
  object: 'block';
  id: string;
  parent: {
    type: 'page_id' | 'block_id' | 'database_id';
    page_id?: string;
    block_id?: string;
    database_id?: string;
  };
  type: BlockType;
  created_time: string;
  created_by: { object: 'user'; id: string };
  last_edited_time: string;
  last_edited_by: { object: 'user'; id: string };
  archived: boolean;
  in_trash: boolean;
  has_children: boolean;

  // Type-specific properties
  paragraph?: { rich_text: RichText[]; color: string };
  heading_1?: { rich_text: RichText[]; is_toggleable: boolean; color: string };
  heading_2?: { rich_text: RichText[]; is_toggleable: boolean; color: string };
  heading_3?: { rich_text: RichText[]; is_toggleable: boolean; color: string };
  bulleted_list_item?: { rich_text: RichText[]; color: string };
  numbered_list_item?: { rich_text: RichText[]; color: string };
  to_do?: { rich_text: RichText[]; checked: boolean; color: string };
  toggle?: { rich_text: RichText[]; color: string };
  code?: { rich_text: RichText[]; caption: RichText[]; language: string };
  quote?: { rich_text: RichText[]; color: string };
  callout?: { rich_text: RichText[]; icon: IconObject; color: string };
  divider?: {};
  // ... etc
}
```

---

## Nested Blocks

Some blocks can contain children:

```typescript
// Create parent block first
const response = await notion.blocks.children.append({
  block_id: 'page-id',
  children: [
    {
      type: 'toggle',
      toggle: {
        rich_text: [{ type: 'text', text: { content: 'Expandable section' } }],
      },
    },
  ],
});

const toggleBlock = response.results[0];

// Then add children to the toggle
await notion.blocks.children.append({
  block_id: toggleBlock.id,
  children: [
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [{ type: 'text', text: { content: 'Content inside toggle' } }],
      },
    },
    {
      type: 'bulleted_list_item',
      bulleted_list_item: {
        rich_text: [{ type: 'text', text: { content: 'Nested bullet' } }],
      },
    },
  ],
});
```

### Two Levels of Nesting in One Request

```typescript
await notion.blocks.children.append({
  block_id: 'page-id',
  children: [
    {
      type: 'toggle',
      toggle: {
        rich_text: [{ type: 'text', text: { content: 'Parent toggle' } }],
        children: [
          {
            type: 'paragraph',
            paragraph: {
              rich_text: [{ type: 'text', text: { content: 'Child paragraph' } }],
            },
          },
        ],
      },
    },
  ],
});
```

---

## Helper Functions

### Convert Markdown to Blocks (Simple)

```typescript
function markdownToBlocks(markdown: string): any[] {
  const lines = markdown.split('\n');
  const blocks: any[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;

    // Headings
    if (line.startsWith('### ')) {
      blocks.push({
        type: 'heading_3',
        heading_3: {
          rich_text: [{ type: 'text', text: { content: line.slice(4) } }],
        },
      });
    } else if (line.startsWith('## ')) {
      blocks.push({
        type: 'heading_2',
        heading_2: {
          rich_text: [{ type: 'text', text: { content: line.slice(3) } }],
        },
      });
    } else if (line.startsWith('# ')) {
      blocks.push({
        type: 'heading_1',
        heading_1: {
          rich_text: [{ type: 'text', text: { content: line.slice(2) } }],
        },
      });
    }
    // Bullets
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: [{ type: 'text', text: { content: line.slice(2) } }],
        },
      });
    }
    // Checkboxes
    else if (line.startsWith('- [ ] ')) {
      blocks.push({
        type: 'to_do',
        to_do: {
          rich_text: [{ type: 'text', text: { content: line.slice(6) } }],
          checked: false,
        },
      });
    } else if (line.startsWith('- [x] ')) {
      blocks.push({
        type: 'to_do',
        to_do: {
          rich_text: [{ type: 'text', text: { content: line.slice(6) } }],
          checked: true,
        },
      });
    }
    // Quote
    else if (line.startsWith('> ')) {
      blocks.push({
        type: 'quote',
        quote: {
          rich_text: [{ type: 'text', text: { content: line.slice(2) } }],
        },
      });
    }
    // Paragraph
    else {
      blocks.push({
        type: 'paragraph',
        paragraph: {
          rich_text: [{ type: 'text', text: { content: line } }],
        },
      });
    }
  }

  return blocks;
}
```

### Extract Plain Text from Blocks

```typescript
function blocksToPlainText(blocks: any[]): string {
  const texts: string[] = [];

  for (const block of blocks) {
    const richText = block[block.type]?.rich_text;
    if (richText) {
      const text = richText.map((rt: any) => rt.plain_text).join('');
      texts.push(text);
    }

    if (block.children) {
      texts.push(blocksToPlainText(block.children));
    }
  }

  return texts.join('\n');
}
```

---

## Limitations

- **Max 100 blocks per request**: Split large content into multiple requests
- **Max 2 levels of nesting per request**: For deeper nesting, make sequential requests
- **Cannot move blocks**: Delete and recreate in new location
- **Some block types are read-only**: `child_page`, `child_database`, `synced_block` (original)
