# Firecrawl Map Method

The `map()` method discovers all URLs on a website extremely fast (2-3 seconds for most sites). It's perfect for understanding site structure before crawling or finding specific pages.

## Basic URL Discovery

```typescript
import { firecrawl } from '@/lib/firecrawl';

const response = await firecrawl.map('https://example.com');

console.log(`Found ${response.links.length} URLs`);
response.links.forEach(url => console.log(url));
```

## Response Structure

```typescript
interface MapResponse {
  success: boolean;
  links: string[];  // Array of discovered URLs
}
```

## Map Options

```typescript
const response = await firecrawl.map('https://example.com', {
  // Maximum URLs to return (default: 1000, max: 30000)
  limit: 5000,

  // Include subdomain URLs (e.g., blog.example.com)
  includeSubdomains: true,

  // Use sitemap.xml if available (default: true)
  ignoreSitemap: false,

  // Only use sitemap, don't crawl
  sitemapOnly: false,

  // Search for specific content
  search: 'pricing',
});
```

## Search Within Site

Find URLs containing specific keywords:

```typescript
// Find all pricing-related pages
const pricingPages = await firecrawl.map('https://example.com', {
  search: 'pricing',
  limit: 100,
});

// Find documentation pages
const docPages = await firecrawl.map('https://example.com', {
  search: 'documentation api reference',
  limit: 500,
});

// Find blog posts about AI
const aiPosts = await firecrawl.map('https://example.com', {
  search: 'artificial intelligence machine learning',
  limit: 200,
});
```

## Include Subdomains

```typescript
const response = await firecrawl.map('https://example.com', {
  includeSubdomains: true,
  limit: 5000,
});

// Results may include:
// - https://example.com/...
// - https://blog.example.com/...
// - https://docs.example.com/...
// - https://api.example.com/...
```

## Sitemap Only Mode

Only read from sitemap.xml (fastest):

```typescript
const response = await firecrawl.map('https://example.com', {
  sitemapOnly: true,
});

// Returns only URLs listed in sitemap.xml
```

## Ignore Sitemap

Discover URLs by crawling only:

```typescript
const response = await firecrawl.map('https://example.com', {
  ignoreSitemap: true,
});

// Discovers URLs by following links, ignoring sitemap.xml
```

## Common Patterns

### Pre-Crawl Discovery

```typescript
export async function discoverAndCrawl(siteUrl: string, section: string) {
  // Step 1: Discover all URLs quickly (2-3 seconds)
  const mapResponse = await firecrawl.map(siteUrl, {
    search: section, // e.g., "blog", "docs", "products"
    limit: 500,
  });

  console.log(`Found ${mapResponse.links.length} ${section} pages`);

  // Step 2: Filter URLs if needed
  const targetUrls = mapResponse.links.filter(url =>
    url.includes(`/${section}/`) && !url.includes('/draft/')
  );

  // Step 3: Batch scrape the filtered URLs
  const scrapeResponse = await firecrawl.batchScrape(targetUrls, {
    formats: ['markdown'],
  });

  return scrapeResponse.data;
}
```

### URL Selection UI

```typescript
// actions/discover-urls.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';

export async function discoverSiteUrls(url: string, searchTerm?: string) {
  const response = await firecrawl.map(url, {
    search: searchTerm,
    limit: 200, // Reasonable limit for UI display
  });

  // Group by path pattern for easier selection
  const grouped = response.links.reduce((acc, link) => {
    try {
      const parsedUrl = new URL(link);
      const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
      const section = pathParts[0] || 'root';

      if (!acc[section]) acc[section] = [];
      acc[section].push(link);
    } catch {
      // Skip invalid URLs
    }
    return acc;
  }, {} as Record<string, string[]>);

  return {
    total: response.links.length,
    grouped,
  };
}
```

### Generate XML Sitemap

```typescript
export async function generateSitemap(siteUrl: string) {
  const response = await firecrawl.map(siteUrl, {
    limit: 10000,
  });

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${response.links.map(url => `  <url>
    <loc>${url}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
  </url>`).join('\n')}
</urlset>`;

  return sitemap;
}
```

### Compare Site Structure

```typescript
export async function compareSiteStructure(url1: string, url2: string) {
  const [site1, site2] = await Promise.all([
    firecrawl.map(url1, { limit: 5000 }),
    firecrawl.map(url2, { limit: 5000 }),
  ]);

  // Extract path patterns
  const getPatterns = (links: string[]) =>
    new Set(links.map(l => {
      try {
        const url = new URL(l);
        return url.pathname.replace(/\/\d+/g, '/:id');
      } catch {
        return l;
      }
    }));

  const patterns1 = getPatterns(site1.links);
  const patterns2 = getPatterns(site2.links);

  return {
    site1: {
      totalUrls: site1.links.length,
      uniquePatterns: patterns1.size,
    },
    site2: {
      totalUrls: site2.links.length,
      uniquePatterns: patterns2.size,
    },
    commonPatterns: [...patterns1].filter(p => patterns2.has(p)),
  };
}
```

## API Route Example

```typescript
// app/api/map/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { url, search, limit = 1000 } = await request.json();

    const response = await firecrawl.map(url, {
      search,
      limit: Math.min(limit, 5000), // Cap at 5000
      includeSubdomains: false,
    });

    // Group URLs by section
    const urlsBySection: Record<string, string[]> = {};

    for (const link of response.links) {
      try {
        const parsedUrl = new URL(link);
        const section = parsedUrl.pathname.split('/')[1] || 'root';
        if (!urlsBySection[section]) urlsBySection[section] = [];
        urlsBySection[section].push(link);
      } catch {
        // Skip invalid URLs
      }
    }

    return NextResponse.json({
      total: response.links.length,
      urls: response.links,
      bySection: urlsBySection,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to map URL';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

## Server Action Example

```typescript
// actions/map.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';

interface MapOptions {
  search?: string;
  limit?: number;
  includeSubdomains?: boolean;
}

export async function mapWebsite(url: string, options?: MapOptions) {
  const response = await firecrawl.map(url, {
    search: options?.search,
    limit: options?.limit || 1000,
    includeSubdomains: options?.includeSubdomains || false,
  });

  return {
    urls: response.links,
    count: response.links.length,
  };
}
```

## Error Handling

```typescript
try {
  const response = await firecrawl.map(url, {
    limit: 1000,
  });

  console.log(`Found ${response.links.length} URLs`);
} catch (error) {
  if (error instanceof Error) {
    console.error('Map failed:', error.message);
  }
}
```

## Limitations & Tips

1. **Speed vs Completeness**: Map prioritizes speed, may miss some URLs
2. **Limit**: Maximum 30,000 URLs per request
3. **Use with Crawl/Batch**: Map for discovery, then crawl/batchScrape specific pages
4. **Sitemap Fallback**: If available, sitemap provides most reliable URLs
5. **Credits**: Map uses 1 credit per call (regardless of URLs returned)
