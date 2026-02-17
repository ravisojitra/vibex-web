---
name: firecrawl
description: Web scraping and data extraction API for AI. Use for scraping websites, extracting structured data, crawling entire sites, and generating sitemaps. Ideal for RAG, lead generation, content aggregation, and competitive analysis.
category: integration
requires: FIRECRAWL_API_KEY
tags: [scraping, web-data, extraction, crawl, ai, rag]
scripts:
  - file: test-api-key.js
    description: Verify API key and check account usage/limits
    trigger: preflight
---

# Firecrawl Web Data Integration

Firecrawl transforms websites into clean, LLM-ready data. It handles JavaScript rendering, bypasses anti-bot measures, and outputs markdown or structured JSON.

## ⚠️ Pre-flight Check

Before writing any code, verify your API key works:

```bash
node .skills/integrations/firecrawl/scripts/test-api-key.js
```

---

## Quick Start

Install the SDK:
```bash
npm install @mendable/firecrawl-js
```

## Initialize Client

```typescript
// lib/firecrawl.ts
import Firecrawl from '@mendable/firecrawl-js';

export const firecrawl = new Firecrawl({
  apiKey: process.env.FIRECRAWL_API_KEY!,
});
```

---

## Core Methods Overview

### 1. scrape() - Single Page Extraction

Extract content from a single URL as markdown, HTML, or structured data.

```typescript
// app/api/scrape/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { url } = await request.json();

  const response = await firecrawl.scrape(url, {
    formats: ['markdown', 'html'],
  });

  // SDK returns data directly (not wrapped in .data)
  return NextResponse.json({
    markdown: response.markdown,
    html: response.html,
    metadata: response.metadata,
  });
}
```

**Response Structure:**
```typescript
interface ScrapeResponse {
  markdown?: string;      // Clean markdown content
  html?: string;          // Cleaned HTML
  rawHtml?: string;       // Original HTML (if requested)
  screenshot?: string;    // Base64 screenshot (if requested)
  links?: string[];       // Links found on page (if requested)
  metadata: {
    title?: string;
    description?: string;
    language?: string;
    sourceURL: string;
    statusCode: number;
    ogImage?: string;
    ogTitle?: string;
  };
}
```

### 2. extract() - Structured Data with AI

Extract structured data using a Zod schema.

```typescript
import { z } from 'zod';
import { firecrawl } from '@/lib/firecrawl';

// Define your schema
const ProductSchema = z.object({
  name: z.string(),
  price: z.number(),
  description: z.string(),
  features: z.array(z.string()),
});

// Extract structured data
const response = await firecrawl.extract({
  urls: ['https://example.com/product'],
  prompt: 'Extract product information from this page',
  schema: ProductSchema,
});

console.log(response.data); // Typed as { name, price, description, features }
```

**Response Structure:**
```typescript
interface ExtractResponse<T> {
  success: boolean;
  data: T;              // Your schema type
  sources?: string[];   // Source URLs (if showSources: true)
  warning?: string;
}
```

### 3. crawl() - Entire Website

Crawl multiple pages from a website. This waits for completion.

```typescript
const response = await firecrawl.crawl('https://example.com', {
  limit: 50,
  maxDiscoveryDepth : 3,
  includePaths: ['/blog/*', '/docs/*'],
  excludePaths: ['/admin/*'],
});

// Response contains array of scraped pages
for (const page of response.data) {
  console.log(page.metadata?.title, page.markdown?.length);
}
```

**Response Structure:**
```typescript
interface CrawlResponse {
  success: boolean;
  status: 'scraping' | 'completed' | 'failed';
  completed: number;
  total: number;
  creditsUsed: number;
  data: Array<{
    markdown?: string;
    html?: string;
    metadata?: {
      title?: string;
      description?: string;
      sourceURL: string;
      statusCode: number;
    };
  }>;
}
```

### 4. map() - URL Discovery

Quickly discover all URLs on a website (blazing fast, 2-3 seconds).

```typescript
const response = await firecrawl.map('https://example.com', {
  limit: 1000,
  includeSubdomains: false,
});

console.log(response.links); // Array of discovered URLs
```

**Response Structure:**
```typescript
interface MapResponse {
  success: boolean;
  links: string[];  // Array of discovered URLs
}
```

### 5. batchScrape() - Multiple URLs

Scrape multiple URLs efficiently in one request.

```typescript
const response = await firecrawl.batchScrape(
  ['https://example.com/page1', 'https://example.com/page2'],
  { formats: ['markdown'] }
);

for (const page of response.data) {
  console.log(page.metadata?.sourceURL, page.markdown?.length);
}
```

### 6. agent() - AI-Powered Web Agent (No URLs Required!)

The most powerful method - describe what you want and let FIRE-1 agent find and extract it.

```typescript
import { z } from 'zod';

const CompanySchema = z.object({
  companies: z.array(z.object({
    name: z.string(),
    website: z.string(),
    description: z.string(),
    founders: z.array(z.string()),
  })),
});

// No URLs needed - just describe what you want!
const response = await firecrawl.agent({
  prompt: 'Find all YC W24 companies in the developer tools space',
  schema: CompanySchema,
});

console.log(response.data.companies);
```

**Response Structure:**
```typescript
interface AgentResponse<T> {
  success: boolean;
  data: T;               // Your schema type
  sources?: string[];    // URLs the agent visited
  creditsUsed: number;   // Credits consumed (varies by complexity)
}
```

**When to use `agent()`:**
- You don't have specific URLs
- Data is spread across multiple sites
- You need to search the web first
- Complex navigation is required (pagination, filters, forms)

---

## Common Use Cases

### RAG Pipeline - Ingest Documentation

```typescript
export async function ingestDocs(siteUrl: string) {
  // Step 1: Discover all doc pages (fast)
  const mapResponse = await firecrawl.map(siteUrl, {
    search: 'documentation',
    limit: 500,
  });

  // Step 2: Batch scrape all pages
  const scrapeResponse = await firecrawl.batchScrape(mapResponse.links, {
    formats: ['markdown'],
  });

  // Step 3: Transform for vector store
  return scrapeResponse.data.map(page => ({
    content: page.markdown,
    url: page.metadata?.sourceURL,
    title: page.metadata?.title,
  }));
}
```

### Lead Generation - Extract Company Data

```typescript
const CompanySchema = z.object({
  name: z.string(),
  description: z.string(),
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  socialLinks: z.array(z.string()),
});

export async function extractCompanyInfo(url: string) {
  const response = await firecrawl.extract({
    urls: [url],
    prompt: 'Extract company contact information and social media links',
    schema: CompanySchema,
  });

  return response.data;
}
```

### E-commerce Price Monitoring

```typescript
const PriceSchema = z.object({
  productName: z.string(),
  currentPrice: z.number(),
  originalPrice: z.number().optional(),
  currency: z.string(),
  inStock: z.boolean(),
});

export async function trackPrice(productUrl: string) {
  const response = await firecrawl.extract({
    urls: [productUrl],
    prompt: 'Extract product pricing information',
    schema: PriceSchema,
  });

  return response.data;
}
```

---

## Server Actions Pattern

```typescript
// actions/scrape.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';

export async function scrapeUrl(url: string) {
  const response = await firecrawl.scrape(url, {
    formats: ['markdown'],
  });

  return {
    content: response.markdown,
    title: response.metadata?.title,
    description: response.metadata?.description,
    url: response.metadata?.sourceURL,
  };
}
```

---

## Async Methods (for long-running jobs)

For large crawls or batch operations, use async methods:

```typescript
// Start crawl without waiting
const job = await firecrawl.startCrawl('https://example.com', {
  limit: 500,
});

console.log('Job ID:', job.id);

// Check status later
const status = await firecrawl.getCrawlStatus(job.id);
console.log(`Progress: ${status.completed}/${status.total}`);

// Cancel if needed
await firecrawl.cancelCrawl(job.id);
```

---

## Available References

- `references/scrape.md` - Scrape options: formats, actions, screenshots, wait
- `references/extract.md` - Structured extraction with Zod/JSON schemas
- `references/crawl.md` - Website crawling, webhooks, async polling
- `references/map.md` - URL discovery and sitemap generation
- `references/agent.md` - AI-powered web agent (FIRE-1) for autonomous data gathering
- `references/supabase-edge.md` - Edge function pattern for Expo/mobile apps

## Available Scripts

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/test-api-key.js` | Verify API key and check usage | **Before writing any code** |

## Important Notes

- **Rate limits**: Check your plan limits with the test script
- **JavaScript rendering**: Firecrawl handles JS-rendered content automatically
- **Actions**: Use actions for infinite scroll, click-to-load content
- **Formats**: Choose `markdown` for LLM input, `html` for full structure
- **Cost**: Scrape = 1 credit, Crawl = 1 credit/page, Extract = 5 credits/page, Agent = 5-50 credits (varies by complexity)
- **Agent**: Use `agent()` when you don't have URLs or need to search/navigate the web autonomously
- **Caching**: Responses cached for 2 days by default (use `maxAge` to control)
