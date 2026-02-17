# Notion OAuth Integration Reference

Complete guide to implementing OAuth for Notion, allowing users to connect their own workspaces.

## When to Use OAuth vs API Key

| Use Case | Authentication Type |
|----------|---------------------|
| Your own workspace/team | `NOTION_API_KEY` (Internal Integration) |
| Users connect their workspaces | `NOTION_ACCESS_TOKEN` (OAuth) |
| SaaS product with Notion integration | OAuth |
| Internal tool for your company | API Key |
| Multi-tenant application | OAuth |

---

## Prerequisites

1. Create a **Public Integration** at [notion.so/my-integrations](https://www.notion.so/my-integrations)
2. Configure OAuth settings:
   - Set redirect URIs (e.g., `https://yourapp.com/api/auth/notion/callback`)
   - Note your Client ID and Client Secret

---

## OAuth Flow Overview

```
1. User clicks "Connect Notion"
         ↓
2. Redirect to Notion authorization URL
         ↓
3. User selects pages to share & authorizes
         ↓
4. Notion redirects to your callback URL with code
         ↓
5. Exchange code for access token
         ↓
6. Store token securely in database
         ↓
7. Use token for API calls
```

---

## Implementation

### Step 1: Generate Authorization URL

```typescript
// app/api/auth/notion/route.ts
import { NextResponse } from 'next/server';

const NOTION_CLIENT_ID = process.env.NOTION_CLIENT_ID!;
const NOTION_REDIRECT_URI = process.env.NOTION_REDIRECT_URI!;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'userId required' }, { status: 400 });
  }

  // Generate state to prevent CSRF and track user
  const state = Buffer.from(JSON.stringify({
    userId,
    timestamp: Date.now(),
    nonce: crypto.randomUUID(),
  })).toString('base64url');

  // Store state in session/database for verification
  // await storeOAuthState(state, userId);

  const authUrl = new URL('https://api.notion.com/v1/oauth/authorize');
  authUrl.searchParams.set('client_id', NOTION_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', NOTION_REDIRECT_URI);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('owner', 'user');
  authUrl.searchParams.set('state', state);

  return NextResponse.redirect(authUrl.toString());
}
```

### Step 2: Handle OAuth Callback

```typescript
// app/api/auth/notion/callback/route.ts
import { NextResponse } from 'next/server';

const NOTION_CLIENT_ID = process.env.NOTION_CLIENT_ID!;
const NOTION_CLIENT_SECRET = process.env.NOTION_CLIENT_SECRET!;
const NOTION_REDIRECT_URI = process.env.NOTION_REDIRECT_URI!;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // Handle user cancellation
  if (error) {
    return NextResponse.redirect('/settings?error=notion_cancelled');
  }

  if (!code || !state) {
    return NextResponse.redirect('/settings?error=invalid_callback');
  }

  try {
    // Verify state to prevent CSRF
    const stateData = JSON.parse(
      Buffer.from(state, 'base64url').toString()
    );
    const userId = stateData.userId;

    // Verify state was issued recently (e.g., within 10 minutes)
    if (Date.now() - stateData.timestamp > 10 * 60 * 1000) {
      return NextResponse.redirect('/settings?error=state_expired');
    }

    // Exchange code for access token
    const tokenResponse = await fetch('https://api.notion.com/v1/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${Buffer.from(
          `${NOTION_CLIENT_ID}:${NOTION_CLIENT_SECRET}`
        ).toString('base64')}`,
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: NOTION_REDIRECT_URI,
      }),
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.json();
      console.error('Token exchange failed:', error);
      return NextResponse.redirect('/settings?error=token_exchange_failed');
    }

    const tokenData = await tokenResponse.json();

    // Store connection in database
    await storeNotionConnection(userId, {
      accessToken: tokenData.access_token,
      botId: tokenData.bot_id,
      workspaceId: tokenData.workspace_id,
      workspaceName: tokenData.workspace_name,
      workspaceIcon: tokenData.workspace_icon,
      ownerUserId: tokenData.owner?.user?.id,
      duplicatedTemplateId: tokenData.duplicated_template_id,
      createdAt: new Date(),
    });

    return NextResponse.redirect('/settings?success=notion_connected');
  } catch (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect('/settings?error=callback_failed');
  }
}
```

### Step 3: Token Response Structure

```typescript
interface NotionTokenResponse {
  access_token: string;
  token_type: 'bearer';
  bot_id: string;
  workspace_id: string;
  workspace_name: string | null;
  workspace_icon: string | null;
  owner: {
    type: 'user' | 'workspace';
    user?: {
      object: 'user';
      id: string;
      name: string | null;
      avatar_url: string | null;
      type: 'person';
      person: { email: string };
    };
  };
  duplicated_template_id: string | null;
  request_id: string;
}
```

---

## Database Schema for Connections

```sql
-- Supabase/PostgreSQL schema
CREATE TABLE notion_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  workspace_name TEXT,
  workspace_icon TEXT,
  owner_user_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, workspace_id)
);

-- Enable RLS
ALTER TABLE notion_connections ENABLE ROW LEVEL SECURITY;

-- Users can only access their own connections
CREATE POLICY "Users can manage own connections"
  ON notion_connections
  FOR ALL
  USING (auth.uid() = user_id);

-- Index for lookups
CREATE INDEX idx_notion_connections_user ON notion_connections(user_id);
```

### TypeScript Types

```typescript
interface NotionConnection {
  id: string;
  userId: string;
  accessToken: string;
  botId: string;
  workspaceId: string;
  workspaceName: string | null;
  workspaceIcon: string | null;
  ownerUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

---

## Store Connection (Server-Side)

```typescript
// lib/notion-connections.ts
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function storeNotionConnection(
  userId: string,
  data: {
    accessToken: string;
    botId: string;
    workspaceId: string;
    workspaceName?: string | null;
    workspaceIcon?: string | null;
    ownerUserId?: string | null;
  }
) {
  const { error } = await supabase
    .from('notion_connections')
    .upsert({
      user_id: userId,
      access_token: data.accessToken, // Consider encrypting
      bot_id: data.botId,
      workspace_id: data.workspaceId,
      workspace_name: data.workspaceName,
      workspace_icon: data.workspaceIcon,
      owner_user_id: data.ownerUserId,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'user_id,workspace_id',
    });

  if (error) throw error;
}

export async function getNotionConnection(userId: string) {
  const { data, error } = await supabase
    .from('notion_connections')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) return null;
  return data;
}

export async function deleteNotionConnection(userId: string) {
  const { error } = await supabase
    .from('notion_connections')
    .delete()
    .eq('user_id', userId);

  if (error) throw error;
}
```

---

## Using OAuth Token

```typescript
// lib/notion.ts
import { Client } from '@notionhq/client';
import { getNotionConnection } from './notion-connections';

export async function getNotionClient(userId: string) {
  const connection = await getNotionConnection(userId);

  if (!connection) {
    throw new Error('Notion not connected');
  }

  return new Client({
    auth: connection.access_token,
  });
}

// Usage in API route
export async function GET(request: Request) {
  const userId = await getUserIdFromSession(request);
  const notion = await getNotionClient(userId);

  const pages = await notion.search({});
  return Response.json(pages);
}
```

---

## Server Action Pattern

```typescript
// actions/notion.ts
'use server';

import { getNotionClient } from '@/lib/notion';
import { auth } from '@/lib/auth';

export async function searchNotionPages(query: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Unauthorized');

  const notion = await getNotionClient(session.user.id);

  const results = await notion.search({
    query,
    filter: { property: 'object', value: 'page' },
    page_size: 20,
  });

  return results.results.map((page: any) => ({
    id: page.id,
    title: page.properties?.title?.title?.[0]?.plain_text || 'Untitled',
    url: page.url,
  }));
}

export async function createNotionPage(databaseId: string, title: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Unauthorized');

  const notion = await getNotionClient(session.user.id);

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: {
      Name: {
        title: [{ type: 'text', text: { content: title } }],
      },
    },
  });

  return { id: page.id, url: (page as any).url };
}
```

---

## Disconnect Notion

```typescript
// app/api/auth/notion/disconnect/route.ts
import { NextResponse } from 'next/server';
import { deleteNotionConnection } from '@/lib/notion-connections';
import { auth } from '@/lib/auth';

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await deleteNotionConnection(session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 });
  }
}
```

---

## React Component

```tsx
// components/NotionConnect.tsx
'use client';

import { useState } from 'react';

interface NotionConnectionStatus {
  connected: boolean;
  workspaceName?: string;
  workspaceIcon?: string;
}

export function NotionConnect({
  status,
  userId,
}: {
  status: NotionConnectionStatus;
  userId: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleConnect = () => {
    window.location.href = `/api/auth/notion?userId=${userId}`;
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await fetch('/api/auth/notion/disconnect', { method: 'POST' });
      window.location.reload();
    } catch (error) {
      console.error('Disconnect failed:', error);
    } finally {
      setLoading(false);
    }
  };

  if (status.connected) {
    return (
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          {status.workspaceIcon && (
            <img
              src={status.workspaceIcon}
              alt=""
              className="w-6 h-6 rounded"
            />
          )}
          <span>Connected to {status.workspaceName}</span>
        </div>
        <button
          onClick={handleDisconnect}
          disabled={loading}
          className="text-red-500 hover:underline"
        >
          {loading ? 'Disconnecting...' : 'Disconnect'}
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleConnect}
      className="px-4 py-2 bg-black text-white rounded hover:bg-gray-800"
    >
      Connect Notion
    </button>
  );
}
```

---

## Token Encryption (Recommended)

For production, encrypt access tokens before storing:

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ENCRYPTION_KEY = process.env.TOKEN_ENCRYPTION_KEY!; // 32 bytes
const ALGORITHM = 'aes-256-gcm';

export function encryptToken(token: string): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);

  let encrypted = cipher.update(token, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

export function decryptToken(encryptedData: string): string {
  const [ivHex, authTagHex, encrypted] = encryptedData.split(':');

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

// Generate encryption key: crypto.randomBytes(32).toString('hex')
```

---

## Error Handling

```typescript
async function handleOAuthError(error: any) {
  switch (error) {
    case 'access_denied':
      return 'User denied access to Notion';
    case 'invalid_grant':
      return 'Authorization code expired or invalid';
    case 'invalid_request':
      return 'Invalid OAuth request parameters';
    default:
      return 'Failed to connect Notion';
  }
}
```

---

## Best Practices

1. **Always verify state parameter** to prevent CSRF attacks
2. **Encrypt tokens at rest** in your database
3. **Use HTTPS** for all OAuth endpoints
4. **Handle token expiration** gracefully
5. **Allow users to disconnect** and revoke access
6. **Log OAuth events** for debugging
7. **Show workspace info** after connection so users know which workspace is linked
8. **Handle multiple workspaces** if users might connect more than one
