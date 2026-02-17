# Firecrawl Scrape Method

The `scrape()` method extracts content from a single URL. It handles JavaScript rendering, anti-bot measures, and outputs clean data.

## Basic Scrape

```typescript
import { firecrawl } from '@/lib/firecrawl';

const response = await firecrawl.scrape('https://example.com', {
  formats: ['markdown'],
});

// Access data directly (SDK unwraps response)
console.log(response.markdown);
console.log(response.metadata.title);
console.log(response.metadata.sourceURL);
```

## Response Structure

```typescript
interface ScrapeResponse {
  markdown?: string;      // Clean markdown (if 'markdown' in formats)
  html?: string;          // Cleaned HTML (if 'html' in formats)
  rawHtml?: string;       // Original HTML (if 'rawHtml' in formats)
  screenshot?: string;    // Base64 PNG (if 'screenshot' in formats)
  links?: string[];       // Links on page (if 'links' in formats)
  actions?: {             // Action results (if actions used)
    screenshots: string[];
  };
  metadata: {
    title?: string;
    description?: string;
    language?: string;
    sourceURL: string;
    statusCode: number;
    ogImage?: string;
    ogTitle?: string;
    ogDescription?: string;
    keywords?: string;
    robots?: string;
  };
  llm_extraction?: unknown; // If using extract format
}
```

## Output Formats

Choose one or more formats:

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown', 'html', 'rawHtml', 'links', 'screenshot', 'screenshot@fullPage'],
});

// Access based on requested formats
response.markdown;        // Clean markdown content
response.html;            // Cleaned HTML
response.rawHtml;         // Original HTML
response.links;           // Array of links found
response.screenshot;      // Base64 screenshot (viewport or full page)
```

## Wait for Content

Wait for page to fully load:

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown'],
  waitFor: 3000, // Wait 3 seconds after page load
});
```

## Actions - Interact Before Scraping

Use actions to scroll, click, or fill forms before extracting content.

### Supported Actions

| Action | Parameters | Description |
|--------|------------|-------------|
| `wait` | `milliseconds` | Wait for specified time |
| `click` | `selector` | Click an element |
| `scroll` | `direction`, `amount` | Scroll the page |
| `write` | `selector`, `text` | Type text into input |
| `press` | `key` | Press a keyboard key |
| `screenshot` | `fullPage` | Take screenshot during actions |

### Infinite Scroll Example

```typescript
const response = await firecrawl.scrape('https://example.com/feed', {
  formats: ['markdown'],
  actions: [
    { type: 'wait', milliseconds: 2000 },
    { type: 'scroll', direction: 'down' },
    { type: 'wait', milliseconds: 2000 },
    { type: 'scroll', direction: 'down' },
    { type: 'wait', milliseconds: 2000 },
    { type: 'scroll', direction: 'down' },
  ],
});
```

### Click Load More Button

```typescript
const response = await firecrawl.scrape('https://example.com/products', {
  formats: ['markdown'],
  actions: [
    { type: 'wait', milliseconds: 1000 },
    { type: 'click', selector: 'button.load-more' },
    { type: 'wait', milliseconds: 2000 },
    { type: 'click', selector: 'button.load-more' },
    { type: 'wait', milliseconds: 2000 },
  ],
});
```

### Fill Form and Submit

```typescript
const response = await firecrawl.scrape('https://example.com/search', {
  formats: ['markdown'],
  actions: [
    { type: 'wait', milliseconds: 1000 },
    { type: 'write', selector: 'input[name="query"]', text: 'AI startups' },
    { type: 'click', selector: 'button[type="submit"]' },
    { type: 'wait', milliseconds: 3000 },
  ],
});
```

## Screenshots

Capture visual snapshots:

```typescript
import fs from 'fs';

// Viewport screenshot
const response = await firecrawl.scrape(url, {
  formats: ['screenshot'],
});

// Full page screenshot
const fullPageResponse = await firecrawl.scrape(url, {
  formats: ['screenshot@fullPage'],
});

// Save screenshot
if (response.screenshot) {
  const buffer = Buffer.from(response.screenshot, 'base64');
  fs.writeFileSync('screenshot.png', buffer);
}
```

## Include/Exclude Content

Filter what content to extract:

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown'],
  includeTags: ['article', 'main', '.content'],
  excludeTags: ['nav', 'footer', '.sidebar', '.ads'],
  onlyMainContent: true, // Auto-detect main content
});
```

## Mobile Viewport

Scrape mobile version:

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown', 'screenshot'],
  mobile: true,
});
```

## Performance Options

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown'],
  timeout: 30000,           // 30 second timeout
  skipTlsVerification: true, // For self-signed certs
  removeBase64Images: true,  // Strip base64 images from output
  blockAds: true,           // Block ads (default: true)
});
```

## Caching

Control response caching:

```typescript
const response = await firecrawl.scrape(url, {
  formats: ['markdown'],
  maxAge: 86400000,     // Cache for 1 day (milliseconds)
  storeInCache: true,   // Store result in cache
});

// Check if response came from cache
console.log(response.metadata.cacheState); // 'hit' or 'miss'
```

## API Route Example

```typescript
// app/api/scrape/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { url, options } = await request.json();

    const response = await firecrawl.scrape(url, {
      formats: ['markdown'],
      waitFor: options?.waitFor || 1000,
      actions: options?.actions,
      onlyMainContent: true,
    });

    return NextResponse.json({
      content: response.markdown,
      title: response.metadata?.title,
      description: response.metadata?.description,
      url: response.metadata?.sourceURL,
      statusCode: response.metadata?.statusCode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Scraping failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

## Server Action Example

```typescript
// actions/scrape.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';

interface ScrapeOptions {
  waitFor?: number;
  includeScreenshot?: boolean;
  actions?: Array<{
    type: string;
    [key: string]: unknown;
  }>;
}

export async function scrapeWebpage(url: string, options?: ScrapeOptions) {
  const formats: string[] = ['markdown'];

  if (options?.includeScreenshot) {
    formats.push('screenshot');
  }

  const response = await firecrawl.scrape(url, {
    formats,
    waitFor: options?.waitFor,
    actions: options?.actions,
  });

  return {
    content: response.markdown,
    screenshot: response.screenshot,
    title: response.metadata?.title,
    description: response.metadata?.description,
    url: response.metadata?.sourceURL,
  };
}
```

## Error Handling

```typescript
try {
  const response = await firecrawl.scrape(url, {
    formats: ['markdown'],
  });

  // Success - use response
  console.log(response.markdown);
} catch (error) {
  // Handle errors
  if (error instanceof Error) {
    if (error.message.includes('blocked')) {
      console.log('Site blocked the request');
    } else if (error.message.includes('timeout')) {
      console.log('Request timed out');
    } else if (error.message.includes('rate limit')) {
      console.log('Rate limit exceeded');
    } else {
      console.log('Scrape failed:', error.message);
    }
  }
}
```

## Common Options Reference

| Option | Type | Description |
|--------|------|-------------|
| `formats` | `string[]` | Output formats: markdown, html, rawHtml, links, screenshot |
| `waitFor` | `number` | Milliseconds to wait after page load |
| `timeout` | `number` | Request timeout in milliseconds |
| `actions` | `Action[]` | Browser actions before scraping |
| `includeTags` | `string[]` | CSS selectors to include |
| `excludeTags` | `string[]` | CSS selectors to exclude |
| `onlyMainContent` | `boolean` | Auto-detect and extract main content |
| `mobile` | `boolean` | Use mobile viewport |
| `skipTlsVerification` | `boolean` | Skip TLS certificate verification |
| `removeBase64Images` | `boolean` | Strip base64 images from output |
| `blockAds` | `boolean` | Block advertisements |
| `maxAge` | `number` | Cache duration in milliseconds |
