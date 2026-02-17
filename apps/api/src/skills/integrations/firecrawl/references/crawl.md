# Firecrawl Crawl Method

The `crawl()` method traverses an entire website, scraping multiple pages based on your configuration. Useful for documentation ingestion, site archiving, and comprehensive data collection.

## Basic Crawl (Synchronous)

The `crawl()` method waits until all pages are scraped:

```typescript
import { firecrawl } from '@/lib/firecrawl';

const response = await firecrawl.crawl('https://example.com', {
  limit: 50,
});

// Access crawled pages
for (const page of response.data) {
  console.log(page.metadata?.title);
  console.log(page.markdown?.length, 'characters');
}
```

## Response Structure

```typescript
interface CrawlResponse {
  success: boolean;
  status: 'scraping' | 'completed' | 'failed';
  completed: number;       // Pages completed
  total: number;           // Total pages found
  creditsUsed: number;     // Credits consumed
  expiresAt: string;       // When results expire
  data: Array<{
    markdown?: string;
    html?: string;
    rawHtml?: string;
    screenshot?: string;
    links?: string[];
    metadata?: {
      title?: string;
      description?: string;
      language?: string;
      sourceURL: string;
      statusCode: number;
      ogImage?: string;
    };
  }>;
}
```

## Crawl Options

```typescript
const response = await firecrawl.crawl('https://docs.example.com', {
  // Number of pages to crawl (required)
  limit: 100,

  // How deep to follow links (0 = only starting URL)
  maxDiscoveryDepth: 3,

  // Only crawl these paths (glob patterns)
  includePaths: ['/docs/*', '/guides/*', '/api/*'],

  // Skip these paths (glob patterns)
  excludePaths: ['/admin/*', '/login', '/signup'],

  // Allow crawling subdomains
  allowSubdomains: false,

  // Allow going to external domains
  allowExternalLinks: false,

  // Scrape options applied to each page
  scrapeOptions: {
    formats: ['markdown'],
    waitFor: 1000,
    onlyMainContent: true,
  },
});
```

## Async Crawl with Polling

For large crawls, use async mode to avoid timeouts:

```typescript
// Start the crawl (returns immediately)
const job = await firecrawl.startCrawl('https://example.com', {
  limit: 500,
  maxDiscoveryDepth: 5,
});

console.log('Crawl started:', job.id);

// Poll for status
let status;
do {
  await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds

  status = await firecrawl.getCrawlStatus(job.id);

  console.log(`Progress: ${status.completed}/${status.total} pages`);
} while (status.status !== 'completed' && status.status !== 'failed');

// Get final results
if (status.status === 'completed') {
  console.log('Crawl complete!', status.data.length, 'pages');

  for (const page of status.data) {
    console.log(page.metadata?.sourceURL);
  }
}
```

## Cancel Crawl

```typescript
// Start async crawl
const job = await firecrawl.startCrawl('https://example.com', {
  limit: 1000,
});

// Later, cancel if needed
await firecrawl.cancelCrawl(job.id);
```

## Get Crawl Errors

```typescript
const status = await firecrawl.getCrawlStatus(crawlId);

// Check for errors on specific pages
const errors = await firecrawl.getCrawlErrors(crawlId);

for (const error of errors) {
  console.log(`Failed: ${error.url} - ${error.message}`);
}
```

## Path Filtering

### Include Specific Paths

```typescript
const response = await firecrawl.crawl('https://example.com', {
  limit: 200,
  includePaths: [
    '/blog/*',           // All blog posts
    '/docs/**',          // All documentation (nested)
    '/products/[0-9]+',  // Product pages with numeric IDs
  ],
});
```

### Exclude Paths

```typescript
const response = await firecrawl.crawl('https://example.com', {
  limit: 200,
  excludePaths: [
    '/admin/*',
    '/api/*',
    '/login',
    '/signup',
    '/privacy-policy',
    '/terms-of-service',
  ],
});
```

## Depth Control

```typescript
// Only the starting URL
const response = await firecrawl.crawl(url, { limit: 1, maxDiscoveryDepth: 0 });

// Starting URL + direct links
const response = await firecrawl.crawl(url, { limit: 50, maxDiscoveryDepth: 1 });

// Two levels deep
const response = await firecrawl.crawl(url, { limit: 100, maxDiscoveryDepth: 2 });

// Deep crawl (careful with large sites)
const response = await firecrawl.crawl(url, { limit: 500, maxDiscoveryDepth: 5 });
```

## Scrape Options per Page

Configure how each page is scraped:

```typescript
const response = await firecrawl.crawl('https://example.com', {
  limit: 100,
  scrapeOptions: {
    formats: ['markdown', 'links'],
    onlyMainContent: true,
    waitFor: 2000,
    excludeTags: ['nav', 'footer', '.sidebar'],
  },
});
```

## Crawl for RAG Pipeline

```typescript
// actions/ingest-docs.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';

export async function ingestDocumentation(siteUrl: string) {
  // Crawl all documentation pages
  const response = await firecrawl.crawl(siteUrl, {
    includePaths: ['/docs/*', '/api/*', '/guides/*'],
    excludePaths: ['/docs/v1/*', '/docs/deprecated/*'],
    limit: 200,
    maxDiscoveryDepth: 4,
    scrapeOptions: {
      formats: ['markdown'],
      onlyMainContent: true,
    },
  });

  // Transform for vector store
  const documents = response.data.map(page => ({
    content: page.markdown || '',
    metadata: {
      url: page.metadata?.sourceURL,
      title: page.metadata?.title,
      description: page.metadata?.description,
    },
  }));

  return documents;
}
```

## API Route with Progress

```typescript
// app/api/crawl/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';

// POST - Start crawl
export async function POST(request: Request) {
  try {
    const { url, options } = await request.json();

    // Start async crawl
    const job = await firecrawl.startCrawl(url, {
      limit: options?.limit || 50,
      maxDiscoveryDepth: options?.maxDiscoveryDepth || 3,
      ...options,
    });

    return NextResponse.json({
      id: job.id,
      status: 'started',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start crawl';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET - Check status
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Missing crawl ID' }, { status: 400 });
  }

  const status = await firecrawl.getCrawlStatus(id);

  return NextResponse.json({
    id,
    status: status.status,
    completed: status.completed,
    total: status.total,
    data: status.status === 'completed' ? status.data : undefined,
  });
}
```

## Webhooks (via API)

For production, use webhooks instead of polling:

```typescript
// Start crawl with webhook URL
const response = await fetch('https://api.firecrawl.dev/v1/crawl', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.FIRECRAWL_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    url: 'https://example.com',
    limit: 100,
    webhook: 'https://your-app.com/api/webhooks/firecrawl',
  }),
});

// Your webhook endpoint
// app/api/webhooks/firecrawl/route.ts
export async function POST(request: Request) {
  const payload = await request.json();

  if (payload.type === 'crawl.completed') {
    const { id, data } = payload;
    console.log(`Crawl ${id} completed with ${data.length} pages`);

    // Process the crawled data
    await processCrawlResults(data);
  }

  if (payload.type === 'crawl.failed') {
    console.error('Crawl failed:', payload.error);
  }

  return new Response('OK');
}
```

## Error Handling

```typescript
try {
  const response = await firecrawl.crawl(url, {
    limit: 100,
  });

  console.log(`Crawled ${response.data.length} pages`);
} catch (error) {
  if (error instanceof Error) {
    if (error.message.includes('rate limit')) {
      console.log('Rate limit exceeded, try again later');
    } else if (error.message.includes('timeout')) {
      console.log('Crawl timed out, use async mode for large sites');
    } else {
      console.log('Crawl failed:', error.message);
    }
  }
}
```

## Best Practices

1. **Set reasonable limits**: Start small (50-100 pages) and increase as needed
2. **Use path filters**: Target specific sections instead of entire sites
3. **Monitor credits**: Each page = 1 credit
4. **Use async for large sites**: Use `startCrawl` for 100+ pages
5. **Implement webhooks**: For production, use webhooks instead of polling
6. **Cache results**: Store crawl results to avoid re-crawling
7. **Set maxDiscoveryDepth**: Prevent infinite crawls on large sites
