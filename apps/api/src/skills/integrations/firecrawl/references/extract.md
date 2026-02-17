# Firecrawl Extract Method

The `extract()` method uses AI to pull structured data from websites. Define a schema, and Firecrawl returns typed JSON.

## Basic Extract with Zod Schema

```typescript
import { firecrawl } from '@/lib/firecrawl';
import { z } from 'zod';

// Define schema using Zod
const ProductSchema = z.object({
  name: z.string().describe('Product name'),
  price: z.number().describe('Price in USD'),
  description: z.string().describe('Product description'),
  rating: z.number().optional().describe('Star rating out of 5'),
  reviews: z.number().optional().describe('Number of reviews'),
});

// Extract from URL
const response = await firecrawl.extract({
  urls: ['https://example.com/product'],
  prompt: 'Extract product information from this page',
  schema: ProductSchema,
});

// Access extracted data
console.log(response.data.name);
console.log(response.data.price);
```

## Response Structure

```typescript
interface ExtractResponse<T> {
  success: boolean;
  data: T;               // Your schema type
  sources?: string[];    // Source URLs (if showSources: true)
  warning?: string;      // Any warnings from extraction
}
```

## Extract from Multiple URLs

```typescript
const urls = [
  'https://example.com/product/1',
  'https://example.com/product/2',
  'https://example.com/product/3',
];

const response = await firecrawl.extract({
  urls,
  prompt: 'Extract product information',
  schema: ProductSchema,
});

// Data is merged from all URLs
console.log(response.data);
```

## Extract Options

```typescript
const response = await firecrawl.extract({
  // Required
  urls: ['https://example.com'],

  // Prompt for AI guidance
  prompt: 'Extract company information',

  // Zod schema (recommended)
  schema: CompanySchema,

  // Show source URLs in response
  showSources: true,

  // Allow following external links
  enableWebSearch: false,
});
```

## Complex Nested Schema

```typescript
const CompanySchema = z.object({
  name: z.string().describe('Company name'),
  description: z.string().describe('What the company does'),
  founded: z.string().optional().describe('Year founded'),

  contact: z.object({
    email: z.string().optional().describe('Contact email'),
    phone: z.string().optional().describe('Phone number'),
    address: z.string().optional().describe('Physical address'),
  }).describe('Contact information'),

  team: z.array(z.object({
    name: z.string().describe('Person name'),
    role: z.string().describe('Job title'),
    linkedin: z.string().optional().describe('LinkedIn URL'),
  })).describe('Team members'),

  socialLinks: z.object({
    twitter: z.string().optional(),
    linkedin: z.string().optional(),
    github: z.string().optional(),
  }).describe('Social media links'),

  funding: z.object({
    total: z.string().optional().describe('Total funding raised'),
    lastRound: z.string().optional().describe('Last funding round type'),
    investors: z.array(z.string()).optional().describe('List of investors'),
  }).optional().describe('Funding information'),
});

const response = await firecrawl.extract({
  urls: [companyUrl],
  prompt: 'Extract comprehensive company information including team, contact, and funding details',
  schema: CompanySchema,
});
```

## JSON Schema (Alternative)

If not using Zod, provide a JSON Schema:

```typescript
const response = await firecrawl.extract({
  urls: [url],
  prompt: 'Extract product information',
  schema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Product name' },
      price: { type: 'number', description: 'Price in USD' },
      features: {
        type: 'array',
        items: { type: 'string' },
        description: 'List of product features',
      },
    },
    required: ['name', 'price'],
  },
});
```

## Prompt-Only Extraction

Let Firecrawl decide the structure:

```typescript
const response = await firecrawl.extract({
  urls: [url],
  prompt: 'Extract all relevant information about pricing plans and features',
});

// response.data has AI-determined structure
console.log(response.data);
```

## Async Extract (for large jobs)

For extracting from many URLs:

```typescript
// Start async extraction
const job = await firecrawl.startExtract({
  urls: manyUrls,
  prompt: 'Extract product data',
  schema: ProductSchema,
});

console.log('Job ID:', job.id);

// Poll for status
const status = await firecrawl.getExtractStatus(job.id);
console.log(`Status: ${status.status}`);

// When complete
if (status.status === 'completed') {
  console.log(status.data);
}
```

## Common Extraction Patterns

### E-commerce Product

```typescript
const ProductSchema = z.object({
  name: z.string(),
  brand: z.string().optional(),
  price: z.number(),
  originalPrice: z.number().optional(),
  currency: z.string(),
  inStock: z.boolean(),
  sku: z.string().optional(),
  images: z.array(z.string()),
  specifications: z.record(z.string()),
  reviews: z.object({
    average: z.number(),
    count: z.number(),
  }).optional(),
});
```

### Job Listing

```typescript
const JobSchema = z.object({
  title: z.string(),
  company: z.string(),
  location: z.string(),
  salary: z.object({
    min: z.number().optional(),
    max: z.number().optional(),
    currency: z.string(),
    period: z.enum(['hourly', 'yearly']),
  }).optional(),
  type: z.enum(['full-time', 'part-time', 'contract', 'remote']),
  requirements: z.array(z.string()),
  responsibilities: z.array(z.string()),
  benefits: z.array(z.string()).optional(),
  applicationUrl: z.string().optional(),
  postedDate: z.string().optional(),
});
```

### Article/Blog Post

```typescript
const ArticleSchema = z.object({
  title: z.string(),
  author: z.string().optional(),
  publishDate: z.string().optional(),
  content: z.string(),
  summary: z.string(),
  tags: z.array(z.string()),
  readingTime: z.number().optional(),
  relatedArticles: z.array(z.object({
    title: z.string(),
    url: z.string(),
  })).optional(),
});
```

### Restaurant/Business Listing

```typescript
const RestaurantSchema = z.object({
  name: z.string(),
  cuisine: z.array(z.string()),
  priceRange: z.enum(['$', '$$', '$$$', '$$$$']),
  rating: z.number(),
  reviewCount: z.number(),
  address: z.string(),
  phone: z.string().optional(),
  hours: z.record(z.string()).optional(),
  features: z.array(z.string()),
  menu: z.array(z.object({
    name: z.string(),
    price: z.number().optional(),
    description: z.string().optional(),
  })).optional(),
});
```

### Event Information

```typescript
const EventSchema = z.object({
  name: z.string(),
  date: z.string(),
  time: z.string().optional(),
  venue: z.object({
    name: z.string(),
    address: z.string(),
  }),
  description: z.string(),
  ticketPrice: z.object({
    min: z.number(),
    max: z.number(),
    currency: z.string(),
  }).optional(),
  organizer: z.string().optional(),
  categories: z.array(z.string()),
  registrationUrl: z.string().optional(),
});
```

## API Route Example

```typescript
// app/api/extract/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';
import { z } from 'zod';

export async function POST(request: Request) {
  try {
    const { urls, prompt, schema } = await request.json();

    const response = await firecrawl.extract({
      urls,
      prompt,
      schema: schema ? z.object(schema) : undefined,
      showSources: true,
    });

    return NextResponse.json({
      data: response.data,
      sources: response.sources,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Extraction failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

## Server Action Example

```typescript
// actions/extract.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';
import { z } from 'zod';

const CompanySchema = z.object({
  name: z.string(),
  description: z.string(),
  email: z.string().optional(),
  phone: z.string().optional(),
});

export async function extractCompanyInfo(url: string) {
  const response = await firecrawl.extract({
    urls: [url],
    prompt: 'Extract company contact information',
    schema: CompanySchema,
  });

  return response.data;
}
```

## Error Handling

```typescript
try {
  const response = await firecrawl.extract({
    urls: [url],
    prompt: 'Extract product data',
    schema: ProductSchema,
  });

  console.log(response.data);
} catch (error) {
  if (error instanceof Error) {
    console.error('Extraction failed:', error.message);

    // Common errors:
    // - "Invalid schema" - Schema format issue
    // - "Rate limit exceeded" - Too many requests
    // - "URL not accessible" - Site blocked or down
  }
}
```

## Tips for Better Extraction

1. **Descriptive field names**: Use clear names like `productName` not `n`
2. **Add `.describe()`**: Helps the AI understand what to extract
3. **Be specific in prompts**: "Extract the main product price, not shipping"
4. **Use optional fields**: Mark fields that might not exist with `.optional()`
5. **Limit array sizes**: Use `.max(10)` to prevent huge responses
6. **Credits**: Extract uses 5 credits per page (more expensive than scrape)
