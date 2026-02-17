# Firecrawl Agent Endpoint

The `agent()` method is Firecrawl's most powerful feature - an AI-powered web agent that searches, navigates, and extracts data autonomously. **No URLs required** - just describe what you want.

## Overview

Unlike `scrape()` or `crawl()` which require URLs, the Agent endpoint:
- **Searches the web** to find relevant sources
- **Navigates complex sites** with pagination, filters, and dynamic content
- **Interacts with elements** - clicks buttons, fills forms, scrolls
- **Extracts structured data** matching your schema
- Uses **FIRE-1**, Firecrawl's web action AI agent

## Basic Usage

```typescript
import { firecrawl } from '@/lib/firecrawl';
import { z } from 'zod';

// Define what you want
const CompanySchema = z.object({
  companies: z.array(z.object({
    name: z.string(),
    description: z.string(),
    website: z.string(),
    founders: z.array(z.string()),
  })),
});

// Just describe it - no URLs needed!
const response = await firecrawl.agent({
  prompt: 'Find all YC W24 companies in the developer tools space',
  schema: CompanySchema,
});

console.log(response.data.companies);
```

## Response Structure

```typescript
interface AgentResponse<T> {
  success: boolean;
  data: T;               // Your schema type
  sources?: string[];    // URLs the agent visited
  creditsUsed: number;   // Credits consumed (varies by complexity)
}
```

## Agent Options

```typescript
const response = await firecrawl.agent({
  // Natural language description of what you want (required)
  prompt: 'Find the top 10 AI startups funded in 2024',

  // Zod schema for structured output (recommended)
  schema: StartupSchema,

  // Optional: Limit which sites to search
  allowedDomains: ['techcrunch.com', 'crunchbase.com'],

  // Optional: Starting URL hint (agent can navigate from here)
  url: 'https://www.ycombinator.com/companies',
});
```

## Use Cases

### 1. Lead Generation

```typescript
const LeadsSchema = z.object({
  leads: z.array(z.object({
    companyName: z.string(),
    website: z.string(),
    email: z.string().optional(),
    phone: z.string().optional(),
    industry: z.string(),
    employeeCount: z.string().optional(),
    description: z.string(),
  })),
});

export async function findLeads(criteria: string) {
  const response = await firecrawl.agent({
    prompt: `Find B2B SaaS companies that ${criteria}. Get their contact information.`,
    schema: LeadsSchema,
  });

  return response.data.leads;
}

// Usage
const leads = await findLeads('provide customer support software');
```

### 2. E-commerce Price Comparison

```typescript
const ProductSchema = z.object({
  products: z.array(z.object({
    name: z.string(),
    price: z.number(),
    store: z.string(),
    url: z.string(),
    inStock: z.boolean(),
    rating: z.number().optional(),
  })),
});

export async function compareProductPrices(productName: string) {
  const response = await firecrawl.agent({
    prompt: `Find "${productName}" across major retailers. Get prices from Amazon, Best Buy, Walmart, and Target.`,
    schema: ProductSchema,
  });

  // Sort by price
  return response.data.products.sort((a, b) => a.price - b.price);
}

// Usage
const deals = await compareProductPrices('Sony WH-1000XM5 headphones');
```

### 3. Real Estate Listings

```typescript
const ListingsSchema = z.object({
  properties: z.array(z.object({
    address: z.string(),
    price: z.number(),
    bedrooms: z.number(),
    bathrooms: z.number(),
    sqft: z.number().optional(),
    listingUrl: z.string(),
    agent: z.string().optional(),
  })),
});

export async function findProperties(location: string, filters: string) {
  const response = await firecrawl.agent({
    prompt: `Find homes for sale in ${location} that are ${filters}`,
    schema: ListingsSchema,
  });

  return response.data.properties;
}

// Usage
const homes = await findProperties('Austin, TX', 'under $500k with 3+ bedrooms');
```

### 4. Job Market Research

```typescript
const JobsSchema = z.object({
  jobs: z.array(z.object({
    title: z.string(),
    company: z.string(),
    location: z.string(),
    salary: z.string().optional(),
    requirements: z.array(z.string()),
    postingUrl: z.string(),
  })),
});

export async function findJobs(role: string, location: string) {
  const response = await firecrawl.agent({
    prompt: `Find ${role} jobs in ${location}. Include remote options.`,
    schema: JobsSchema,
  });

  return response.data.jobs;
}

// Usage
const jobs = await findJobs('Senior React Developer', 'San Francisco');
```

### 5. Competitive Analysis

```typescript
const CompetitorSchema = z.object({
  competitors: z.array(z.object({
    name: z.string(),
    website: z.string(),
    pricing: z.string().optional(),
    features: z.array(z.string()),
    targetMarket: z.string(),
    fundingRaised: z.string().optional(),
  })),
});

export async function analyzeCompetitors(industry: string) {
  const response = await firecrawl.agent({
    prompt: `Find the top competitors in the ${industry} space. Get their pricing, features, and funding information.`,
    schema: CompetitorSchema,
  });

  return response.data.competitors;
}

// Usage
const competitors = await analyzeCompetitors('AI code review tools');
```

### 6. Dataset Building

```typescript
const RestaurantSchema = z.object({
  restaurants: z.array(z.object({
    name: z.string(),
    cuisine: z.string(),
    rating: z.number(),
    priceRange: z.string(),
    address: z.string(),
    phone: z.string().optional(),
    hours: z.string().optional(),
  })),
});

export async function buildDataset(query: string) {
  const response = await firecrawl.agent({
    prompt: query,
    schema: RestaurantSchema,
  });

  return response.data.restaurants;
}

// Usage
const dataset = await buildDataset('Find all Thai restaurants in Brooklyn with 4+ star ratings');
```

## API Route Example

```typescript
// app/api/agent/route.ts
import { firecrawl } from '@/lib/firecrawl';
import { NextResponse } from 'next/server';
import { z } from 'zod';

export async function POST(request: Request) {
  try {
    const { prompt, schema } = await request.json();

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    const response = await firecrawl.agent({
      prompt,
      schema: schema ? z.object(schema) : undefined,
    });

    return NextResponse.json({
      data: response.data,
      sources: response.sources,
      creditsUsed: response.creditsUsed,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Agent request failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

## Server Action Example

```typescript
// actions/agent.ts
'use server';

import { firecrawl } from '@/lib/firecrawl';
import { z } from 'zod';

const CompanySchema = z.object({
  companies: z.array(z.object({
    name: z.string(),
    website: z.string(),
    description: z.string(),
  })),
});

export async function findCompanies(query: string) {
  const response = await firecrawl.agent({
    prompt: query,
    schema: CompanySchema,
  });

  return {
    companies: response.data.companies,
    sources: response.sources,
  };
}
```

## FIRE-1 with Scrape Endpoint

You can also use FIRE-1 agent capabilities with the `scrape()` endpoint for sites that require navigation:

```typescript
const response = await firecrawl.scrape('https://complex-site.com', {
  formats: ['markdown'],
  agent: {
    model: 'FIRE-1',
    prompt: 'Navigate to the pricing page and find the enterprise plan details',
  },
});
```

## Prompt-Only Mode (No Schema)

Let the AI decide the structure:

```typescript
const response = await firecrawl.agent({
  prompt: 'What are the latest funding rounds in AI infrastructure?',
});

// AI determines the response structure
console.log(response.data);
```

## Error Handling

```typescript
try {
  const response = await firecrawl.agent({
    prompt: 'Find all restaurants in NYC',
    schema: RestaurantSchema,
  });

  console.log(`Found ${response.data.restaurants.length} restaurants`);
  console.log(`Used ${response.creditsUsed} credits`);
} catch (error) {
  if (error instanceof Error) {
    if (error.message.includes('rate limit')) {
      console.log('Rate limit exceeded');
    } else if (error.message.includes('credits')) {
      console.log('Insufficient credits');
    } else {
      console.log('Agent failed:', error.message);
    }
  }
}
```

## Best Practices

1. **Be specific in prompts**: "Find YC W24 dev tools companies" is better than "Find startups"
2. **Use schemas**: Structured output is more reliable than free-form
3. **Add constraints**: "Top 10", "in 2024", "under $500" help narrow results
4. **Monitor credits**: Agent uses variable credits based on complexity
5. **Handle partial results**: Complex queries may return partial data

## Pricing & Credits

- Agent uses **dynamic pricing** based on query complexity
- Simple queries: ~5-10 credits
- Complex multi-site queries: ~20-50 credits
- Free tier: 5 agent runs per day
- Check `response.creditsUsed` to monitor consumption

## When to Use Agent vs Other Methods

| Use Case | Recommended Method |
|----------|-------------------|
| Scrape known URL | `scrape()` |
| Crawl entire site | `crawl()` |
| Extract from specific pages | `extract()` |
| **Find data across the web** | `agent()` |
| **No URL, just a question** | `agent()` |
| **Navigate complex sites** | `agent()` with FIRE-1 |
