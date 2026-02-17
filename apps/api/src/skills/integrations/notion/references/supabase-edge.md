# Notion + Supabase Edge Functions

Pattern for using Notion in Supabase Edge Functions, ideal for Expo/React Native mobile apps.

## Why Edge Functions?

```
┌──────────────────┐     ┌─────────────────────┐     ┌─────────────┐
│  Expo/RN App     │────▶│  Supabase Edge Fn   │────▶│  Notion API │
│  (no API keys)   │     │  (secure tokens)    │     │             │
└──────────────────┘     └─────────────────────┘     └─────────────┘
```

- **API Key Security**: Never expose credentials in mobile apps
- **Reduce Client Bundle**: No SDK needed on mobile
- **Custom Business Logic**: Transform data before sending to client
- **Per-User Access**: Support both shared and user-connected workspaces
- **Rate Limiting**: Control API usage per user

---

## Setup

### 1. Install Supabase CLI

```bash
npm install -g supabase
supabase init
```

### 2. Create Edge Function

```bash
supabase functions new notion-proxy
```

### 3. Set Environment Variables

```bash
# For shared workspace (internal integration)
supabase secrets set NOTION_API_KEY=secret_xxxxxxxxxxxxx

# Supabase credentials for user lookups
supabase secrets set SUPABASE_URL=https://xxx.supabase.co
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=eyJxxx
```

---

## Edge Function Implementation

### Basic Proxy (Shared Workspace)

```typescript
// supabase/functions/notion-proxy/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { Client } from 'npm:@notionhq/client@2.2.14';

const NOTION_API_KEY = Deno.env.get('NOTION_API_KEY')!;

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
    const notion = new Client({ auth: NOTION_API_KEY });
    const { action, payload } = await req.json();

    let result;

    switch (action) {
      case 'search':
        result = await searchPages(notion, payload);
        break;
      case 'queryDatabase':
        result = await queryDatabase(notion, payload);
        break;
      case 'getPage':
        result = await getPage(notion, payload);
        break;
      case 'createPage':
        result = await createPage(notion, payload);
        break;
      case 'updatePage':
        result = await updatePage(notion, payload);
        break;
      case 'getBlocks':
        result = await getBlockChildren(notion, payload);
        break;
      case 'appendBlocks':
        result = await appendBlocks(notion, payload);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Notion proxy error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// Action Handlers
async function searchPages(notion: Client, payload: any) {
  const { query, filter, pageSize = 20 } = payload;

  const response = await notion.search({
    query,
    filter: filter ? { property: 'object', value: filter } : undefined,
    page_size: pageSize,
  });

  return {
    results: response.results.map(simplifyPage),
    hasMore: response.has_more,
    nextCursor: response.next_cursor,
  };
}

async function queryDatabase(notion: Client, payload: any) {
  const { databaseId, filter, sorts, pageSize = 50, startCursor } = payload;

  const response = await notion.databases.query({
    database_id: databaseId,
    filter,
    sorts,
    page_size: pageSize,
    start_cursor: startCursor,
  });

  return {
    results: response.results.map(simplifyPage),
    hasMore: response.has_more,
    nextCursor: response.next_cursor,
  };
}

async function getPage(notion: Client, payload: any) {
  const { pageId } = payload;

  const page = await notion.pages.retrieve({ page_id: pageId });

  return simplifyPage(page);
}

async function createPage(notion: Client, payload: any) {
  const { databaseId, properties, children } = payload;

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties,
    children,
  });

  return {
    id: page.id,
    url: (page as any).url,
  };
}

async function updatePage(notion: Client, payload: any) {
  const { pageId, properties, archived } = payload;

  const page = await notion.pages.update({
    page_id: pageId,
    properties,
    archived,
  });

  return {
    id: page.id,
    url: (page as any).url,
  };
}

async function getBlockChildren(notion: Client, payload: any) {
  const { blockId, pageSize = 100, startCursor } = payload;

  const response = await notion.blocks.children.list({
    block_id: blockId,
    page_size: pageSize,
    start_cursor: startCursor,
  });

  return {
    results: response.results.map(simplifyBlock),
    hasMore: response.has_more,
    nextCursor: response.next_cursor,
  };
}

async function appendBlocks(notion: Client, payload: any) {
  const { blockId, children, after } = payload;

  const response = await notion.blocks.children.append({
    block_id: blockId,
    children,
    after,
  });

  return {
    results: response.results.map((block) => ({
      id: block.id,
      type: block.type,
    })),
  };
}

// Simplify response objects for mobile
function simplifyPage(page: any) {
  const props: Record<string, any> = {};

  for (const [key, value] of Object.entries(page.properties || {})) {
    props[key] = extractPropertyValue(value as any);
  }

  return {
    id: page.id,
    url: page.url,
    createdTime: page.created_time,
    lastEditedTime: page.last_edited_time,
    archived: page.archived,
    properties: props,
  };
}

function extractPropertyValue(prop: any): any {
  switch (prop.type) {
    case 'title':
      return prop.title.map((t: any) => t.plain_text).join('');
    case 'rich_text':
      return prop.rich_text.map((t: any) => t.plain_text).join('');
    case 'number':
      return prop.number;
    case 'select':
      return prop.select?.name || null;
    case 'multi_select':
      return prop.multi_select.map((s: any) => s.name);
    case 'status':
      return prop.status?.name || null;
    case 'date':
      return prop.date?.start || null;
    case 'checkbox':
      return prop.checkbox;
    case 'url':
      return prop.url;
    case 'email':
      return prop.email;
    case 'phone_number':
      return prop.phone_number;
    case 'people':
      return prop.people.map((p: any) => ({ id: p.id, name: p.name }));
    case 'relation':
      return prop.relation.map((r: any) => r.id);
    default:
      return null;
  }
}

function simplifyBlock(block: any) {
  const content = block[block.type];

  return {
    id: block.id,
    type: block.type,
    hasChildren: block.has_children,
    content: content?.rich_text
      ? content.rich_text.map((t: any) => t.plain_text).join('')
      : null,
    checked: content?.checked,
    language: content?.language,
  };
}
```

---

## Per-User OAuth Token Pattern

For apps where users connect their own Notion workspaces:

```typescript
// supabase/functions/notion-proxy/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Client } from 'npm:@notionhq/client@2.2.14';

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
    // Verify user authentication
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

    // Get user's Notion access token
    const { data: connection, error: connError } = await supabase
      .from('notion_connections')
      .select('access_token')
      .eq('user_id', user.id)
      .single();

    if (connError || !connection) {
      return new Response(
        JSON.stringify({ error: 'Notion not connected', code: 'NOTION_NOT_CONNECTED' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Notion client with user's token
    const notion = new Client({ auth: connection.access_token });

    const { action, payload } = await req.json();

    // Process action (same as basic proxy)
    let result;
    switch (action) {
      case 'search':
        result = await searchPages(notion, payload);
        break;
      // ... other actions
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Notion proxy error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## React Native/Expo Client

### Setup Supabase Client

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

### Notion API Wrapper

```typescript
// lib/notion.ts
import { supabase } from './supabase';

interface Page {
  id: string;
  url: string;
  createdTime: string;
  lastEditedTime: string;
  archived: boolean;
  properties: Record<string, any>;
}

interface Block {
  id: string;
  type: string;
  hasChildren: boolean;
  content: string | null;
  checked?: boolean;
  language?: string;
}

async function callNotionProxy<T>(action: string, payload?: any): Promise<T> {
  const { data, error } = await supabase.functions.invoke('notion-proxy', {
    body: { action, payload },
  });

  if (error) {
    throw new Error(error.message);
  }

  if (data.error) {
    throw new Error(data.error);
  }

  return data;
}

export const notion = {
  // Search
  async search(options?: {
    query?: string;
    filter?: 'page' | 'database';
    pageSize?: number;
  }): Promise<{ results: Page[]; hasMore: boolean; nextCursor: string | null }> {
    return callNotionProxy('search', options);
  },

  // Database queries
  async queryDatabase(options: {
    databaseId: string;
    filter?: any;
    sorts?: any[];
    pageSize?: number;
    startCursor?: string;
  }): Promise<{ results: Page[]; hasMore: boolean; nextCursor: string | null }> {
    return callNotionProxy('queryDatabase', options);
  },

  // Pages
  async getPage(pageId: string): Promise<Page> {
    return callNotionProxy('getPage', { pageId });
  },

  async createPage(options: {
    databaseId: string;
    properties: Record<string, any>;
    children?: any[];
  }): Promise<{ id: string; url: string }> {
    return callNotionProxy('createPage', options);
  },

  async updatePage(options: {
    pageId: string;
    properties?: Record<string, any>;
    archived?: boolean;
  }): Promise<{ id: string; url: string }> {
    return callNotionProxy('updatePage', options);
  },

  // Blocks
  async getBlockChildren(options: {
    blockId: string;
    pageSize?: number;
    startCursor?: string;
  }): Promise<{ results: Block[]; hasMore: boolean; nextCursor: string | null }> {
    return callNotionProxy('getBlocks', options);
  },

  async appendBlocks(options: {
    blockId: string;
    children: any[];
    after?: string;
  }): Promise<{ results: { id: string; type: string }[] }> {
    return callNotionProxy('appendBlocks', options);
  },
};
```

---

## React Query Integration

```typescript
// hooks/useNotion.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notion } from '../lib/notion';

// Query database
export function useDatabaseQuery(
  databaseId: string,
  filter?: any,
  sorts?: any[]
) {
  return useQuery({
    queryKey: ['notion', 'database', databaseId, filter, sorts],
    queryFn: () => notion.queryDatabase({ databaseId, filter, sorts }),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

// Get single page
export function usePage(pageId: string) {
  return useQuery({
    queryKey: ['notion', 'page', pageId],
    queryFn: () => notion.getPage(pageId),
    enabled: !!pageId,
  });
}

// Get page content (blocks)
export function usePageContent(pageId: string) {
  return useQuery({
    queryKey: ['notion', 'blocks', pageId],
    queryFn: () => notion.getBlockChildren({ blockId: pageId }),
    enabled: !!pageId,
  });
}

// Search pages
export function useNotionSearch(query: string) {
  return useQuery({
    queryKey: ['notion', 'search', query],
    queryFn: () => notion.search({ query, filter: 'page' }),
    enabled: query.length > 0,
  });
}

// Create page mutation
export function useCreatePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notion.createPage,
    onSuccess: (_, variables) => {
      // Invalidate database query
      queryClient.invalidateQueries({
        queryKey: ['notion', 'database', variables.databaseId],
      });
    },
  });
}

// Update page mutation
export function useUpdatePage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notion.updatePage,
    onSuccess: (_, variables) => {
      // Invalidate page query
      queryClient.invalidateQueries({
        queryKey: ['notion', 'page', variables.pageId],
      });
      // Invalidate any database queries
      queryClient.invalidateQueries({
        queryKey: ['notion', 'database'],
      });
    },
  });
}
```

---

## React Native Components

### Task List

```tsx
// components/TaskList.tsx
import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useDatabaseQuery, useUpdatePage } from '../hooks/useNotion';

interface TaskListProps {
  databaseId: string;
}

export function TaskList({ databaseId }: TaskListProps) {
  const {
    data,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useDatabaseQuery(databaseId, {
    property: 'Status',
    select: { does_not_equal: 'Done' },
  });

  const updatePage = useUpdatePage();

  const handleComplete = async (pageId: string) => {
    await updatePage.mutateAsync({
      pageId,
      properties: {
        Status: { select: { name: 'Done' } },
      },
    });
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <Text style={{ color: 'red', textAlign: 'center' }}>
          {error.message}
        </Text>
        <TouchableOpacity
          onPress={() => refetch()}
          style={{ marginTop: 12, padding: 8 }}
        >
          <Text style={{ color: '#007AFF' }}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={data?.results || []}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={{
            padding: 16,
            borderBottomWidth: 1,
            borderBottomColor: '#eee',
            flexDirection: 'row',
            alignItems: 'center',
          }}
          onPress={() => handleComplete(item.id)}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: '#ccc',
              marginRight: 12,
            }}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '500' }}>
              {item.properties.Name || 'Untitled'}
            </Text>
            {item.properties.Status && (
              <Text style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                {item.properties.Status}
              </Text>
            )}
          </View>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <View style={{ padding: 40, alignItems: 'center' }}>
          <Text style={{ color: '#999' }}>No tasks found</Text>
        </View>
      }
    />
  );
}
```

### Create Task Form

```tsx
// components/CreateTaskForm.tsx
import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useCreatePage } from '../hooks/useNotion';

interface CreateTaskFormProps {
  databaseId: string;
  onSuccess?: () => void;
}

export function CreateTaskForm({ databaseId, onSuccess }: CreateTaskFormProps) {
  const [title, setTitle] = useState('');
  const createPage = useCreatePage();

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a task title');
      return;
    }

    try {
      await createPage.mutateAsync({
        databaseId,
        properties: {
          Name: {
            title: [{ type: 'text', text: { content: title.trim() } }],
          },
          Status: {
            select: { name: 'To Do' },
          },
        },
      });

      setTitle('');
      onSuccess?.();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ padding: 16 }}
    >
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="New task..."
        style={{
          borderWidth: 1,
          borderColor: '#ddd',
          borderRadius: 8,
          padding: 12,
          fontSize: 16,
          marginBottom: 12,
        }}
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
      />
      <TouchableOpacity
        onPress={handleSubmit}
        disabled={createPage.isPending}
        style={{
          backgroundColor: createPage.isPending ? '#ccc' : '#007AFF',
          padding: 14,
          borderRadius: 8,
          alignItems: 'center',
        }}
      >
        <Text style={{ color: 'white', fontWeight: '600' }}>
          {createPage.isPending ? 'Creating...' : 'Add Task'}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}
```

---

## Deploy

```bash
# Deploy function
supabase functions deploy notion-proxy

# Verify secrets are set
# Dashboard: Settings > Edge Functions > Secrets
```

---

## Testing Locally

```bash
# Start Supabase locally
supabase start

# Set secrets for local development
supabase secrets set NOTION_API_KEY=secret_xxxxx

# Serve function locally
supabase functions serve notion-proxy --env-file .env.local

# Test the function
curl -X POST http://localhost:54321/functions/v1/notion-proxy \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{"action": "search", "payload": {"query": "test"}}'
```

---

## Best Practices

1. **Never expose tokens in mobile apps** - always use Edge Functions
2. **Simplify responses** - reduce payload size for mobile
3. **Implement caching** - use React Query or similar
4. **Handle offline gracefully** - queue writes for later
5. **Rate limit per user** - prevent abuse
6. **Log API calls** - for debugging and monitoring
7. **Use TypeScript** - for better type safety
8. **Test thoroughly** - especially error cases
