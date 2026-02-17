# Firecrawl with Supabase Edge Functions

For Expo/React Native mobile apps, use Supabase Edge Functions to proxy Firecrawl API calls. This keeps your API key secure and provides a consistent backend for mobile clients.

## Why Edge Functions?

1. **API Key Security**: Never expose `FIRECRAWL_API_KEY` in mobile apps
2. **Rate Limiting**: Control usage per user at the edge
3. **Caching**: Cache responses to reduce API costs
4. **Cross-Platform**: Same endpoint for iOS, Android, and web

---

## Setup Supabase Edge Function

### 1. Create the Edge Function

```bash
supabase functions new firecrawl-scrape
```

### 2. Add Environment Variable

```bash
supabase secrets set FIRECRAWL_API_KEY=fc-xxxxxxxx
```

### 3. Implement the Function

```typescript
// supabase/functions/firecrawl-scrape/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
const FIRECRAWL_BASE_URL = 'https://api.firecrawl.dev/v1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { url, options } = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Call Firecrawl API
    const response = await fetch(`${FIRECRAWL_BASE_URL}/scrape`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        formats: options?.formats || ['markdown'],
        waitFor: options?.waitFor,
        actions: options?.actions,
        onlyMainContent: options?.onlyMainContent ?? true,
      }),
    });

    const data = await response.json();

    // API returns { success, data: { markdown, metadata, ... } }
    // Return the data object directly for easier client use
    if (data.success) {
      return new Response(
        JSON.stringify(data.data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: data.error || 'Scrape failed' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to scrape URL' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

### 4. Deploy

```bash
supabase functions deploy firecrawl-scrape
```

---

## Edge Function: Extract Structured Data

```typescript
// supabase/functions/firecrawl-extract/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { urls, prompt, schema } = await req.json();

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return new Response(
        JSON.stringify({ error: 'URLs array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const response = await fetch('https://api.firecrawl.dev/v1/extract', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ urls, prompt, schema }),
    });

    const result = await response.json();

    // Return extracted data
    if (result.success) {
      return new Response(
        JSON.stringify({ data: result.data, sources: result.sources }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: result.error || 'Extraction failed' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Extraction failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## Expo/React Native Client

### Install Supabase Client

```bash
npx expo install @supabase/supabase-js
```

### Initialize Supabase

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
```

### Create Firecrawl Hook

```typescript
// hooks/useFirecrawl.ts
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

interface ScrapeOptions {
  formats?: ('markdown' | 'html' | 'screenshot')[];
  waitFor?: number;
  onlyMainContent?: boolean;
}

interface ScrapeResult {
  markdown?: string;
  html?: string;
  screenshot?: string;
  metadata?: {
    title?: string;
    description?: string;
    sourceURL?: string;
    statusCode?: number;
  };
}

export function useFirecrawl() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrape = async (url: string, options?: ScrapeOptions): Promise<ScrapeResult | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('firecrawl-scrape', {
        body: { url, options },
      });

      if (fnError) throw fnError;

      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scrape failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const extract = async <T>(
    urls: string[],
    prompt: string,
    schema?: Record<string, unknown>
  ): Promise<{ data: T; sources?: string[] } | null> => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('firecrawl-extract', {
        body: { urls, prompt, schema },
      });

      if (fnError) throw fnError;

      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    scrape,
    extract,
    loading,
    error,
  };
}
```

### Usage in Expo Component

```typescript
// app/scraper.tsx
import { useState } from 'react';
import { View, Text, TextInput, Button, ScrollView, ActivityIndicator } from 'react-native';
import { useFirecrawl } from '@/hooks/useFirecrawl';

export default function ScraperScreen() {
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const { scrape, loading, error } = useFirecrawl();

  const handleScrape = async () => {
    const result = await scrape(url, {
      formats: ['markdown'],
      onlyMainContent: true,
    });

    if (result) {
      setContent(result.markdown || '');
      setTitle(result.metadata?.title || '');
    }
  };

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <TextInput
        value={url}
        onChangeText={setUrl}
        placeholder="Enter URL to scrape"
        style={{
          borderWidth: 1,
          borderColor: '#ccc',
          padding: 12,
          borderRadius: 8,
          marginBottom: 12,
        }}
      />

      <Button
        title={loading ? 'Scraping...' : 'Scrape URL'}
        onPress={handleScrape}
        disabled={loading || !url}
      />

      {loading && <ActivityIndicator style={{ marginTop: 20 }} />}

      {error && (
        <Text style={{ color: 'red', marginTop: 12 }}>{error}</Text>
      )}

      {title && (
        <Text style={{ fontSize: 18, fontWeight: 'bold', marginTop: 16 }}>{title}</Text>
      )}

      {content && (
        <ScrollView style={{ marginTop: 12, flex: 1 }}>
          <Text>{content}</Text>
        </ScrollView>
      )}
    </View>
  );
}
```

---

## Extract with Schema in Expo

```typescript
// Example: Extract product info from URL
import { useFirecrawl } from '@/hooks/useFirecrawl';

interface ProductInfo {
  name: string;
  price: number;
  description: string;
  inStock: boolean;
}

export function useProductExtractor() {
  const { extract, loading, error } = useFirecrawl();

  const extractProduct = async (productUrl: string) => {
    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Product name' },
        price: { type: 'number', description: 'Price in USD' },
        description: { type: 'string', description: 'Product description' },
        inStock: { type: 'boolean', description: 'Whether item is in stock' },
      },
      required: ['name', 'price'],
    };

    const result = await extract<ProductInfo>(
      [productUrl],
      'Extract product information from this page',
      schema
    );

    return result?.data || null;
  };

  return { extractProduct, loading, error };
}

// Usage in component
function ProductScanner() {
  const { extractProduct, loading } = useProductExtractor();
  const [product, setProduct] = useState<ProductInfo | null>(null);

  const handleScan = async (url: string) => {
    const result = await extractProduct(url);
    if (result) setProduct(result);
  };

  return (
    <View>
      {loading && <ActivityIndicator />}
      {product && (
        <>
          <Text style={{ fontSize: 18, fontWeight: 'bold' }}>{product.name}</Text>
          <Text style={{ fontSize: 24, color: 'green' }}>${product.price}</Text>
          <Text>{product.description}</Text>
          <Text>{product.inStock ? '✅ In Stock' : '❌ Out of Stock'}</Text>
        </>
      )}
    </View>
  );
}
```

---

## Edge Function with User Auth

Require authentication and track usage:

```typescript
// supabase/functions/firecrawl-scrape/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify user auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check user's usage quota (optional)
    const { count } = await supabase
      .from('scrape_usage')
      .select('*', { count: 'exact' })
      .eq('user_id', user.id)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    if (count && count >= 100) { // 100 scrapes per day limit
      return new Response(
        JSON.stringify({ error: 'Daily limit exceeded' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { url, options } = await req.json();

    // Call Firecrawl
    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        formats: options?.formats || ['markdown'],
        onlyMainContent: true,
      }),
    });

    const result = await response.json();

    // Log usage
    await supabase.from('scrape_usage').insert({
      user_id: user.id,
      url,
      credits_used: 1,
    });

    if (result.success) {
      return new Response(
        JSON.stringify(result.data),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: result.error || 'Scrape failed' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## SQL for Usage Tracking

```sql
-- Create usage tracking table
create table scrape_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) not null,
  url text not null,
  credits_used integer default 1,
  created_at timestamptz default now()
);

-- Enable RLS
alter table scrape_usage enable row level security;

-- Users can only see their own usage
create policy "Users can view own usage"
  on scrape_usage for select
  using (auth.uid() = user_id);

-- Index for quota checks
create index idx_scrape_usage_user_date
  on scrape_usage(user_id, created_at);
```

---

## Best Practices

1. **Always use Edge Functions**: Never call Firecrawl directly from mobile
2. **Implement rate limiting**: Prevent abuse and control costs
3. **Cache responses**: Store results in Supabase for repeated requests
4. **Handle errors gracefully**: Show user-friendly messages in the app
5. **Log usage**: Track API consumption per user for billing/quotas
6. **Return cleaned data**: Transform Firecrawl responses for easier client use
