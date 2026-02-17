# Linear + Supabase Edge Functions

Pattern for using Linear in Supabase Edge Functions, ideal for Expo mobile apps.

## Why Edge Functions?

- Keep API keys secure (never expose to mobile clients)
- Reduce client bundle size (no SDK needed on mobile)
- Add custom business logic before/after Linear API calls
- Centralized error handling and logging

## Setup

### 1. Install Supabase CLI

```bash
npm install -g supabase
supabase init
```

### 2. Create Edge Function

```bash
supabase functions new linear-proxy
```

### 3. Set Environment Variables

```bash
# Local development
supabase secrets set LINEAR_API_KEY=lin_api_xxxxxxxxxxxxx

# In Supabase dashboard: Settings > Edge Functions > Secrets
```

## Basic Edge Function

```typescript
// supabase/functions/linear-proxy/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { LinearClient } from 'npm:@linear/sdk@25.0.0';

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
    const linear = new LinearClient({
      apiKey: Deno.env.get('LINEAR_API_KEY')!,
    });

    const { action, payload } = await req.json();

    let result;

    switch (action) {
      case 'getIssues':
        result = await getIssues(linear, payload);
        break;
      case 'createIssue':
        result = await createIssue(linear, payload);
        break;
      case 'updateIssue':
        result = await updateIssue(linear, payload);
        break;
      case 'getTeams':
        result = await getTeams(linear);
        break;
      case 'getProjects':
        result = await getProjects(linear, payload);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Linear proxy error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// Action handlers
async function getIssues(linear: LinearClient, payload: any) {
  const { teamId, state, assigneeId, first = 50 } = payload;

  const filter: any = {};
  if (teamId) filter.team = { id: { eq: teamId } };
  if (state) filter.state = { type: { eq: state } };
  if (assigneeId) filter.assignee = { id: { eq: assigneeId } };

  const issues = await linear.issues({
    first,
    filter: Object.keys(filter).length > 0 ? filter : undefined,
  });

  return {
    issues: issues.nodes.map(issue => ({
      id: issue.id,
      identifier: issue.identifier,
      title: issue.title,
      description: issue.description,
      priority: issue.priority,
      priorityLabel: issue.priorityLabel,
      url: issue.url,
      createdAt: issue.createdAt,
      updatedAt: issue.updatedAt,
    })),
    pageInfo: issues.pageInfo,
  };
}

async function createIssue(linear: LinearClient, payload: any) {
  const { teamId, title, description, priority, assigneeId, labelIds } = payload;

  const result = await linear.createIssue({
    teamId,
    title,
    description,
    priority,
    assigneeId,
    labelIds,
  });

  if (!result.success) {
    throw new Error('Failed to create issue');
  }

  const issue = await result.issue;
  return {
    id: issue?.id,
    identifier: issue?.identifier,
    title: issue?.title,
    url: issue?.url,
  };
}

async function updateIssue(linear: LinearClient, payload: any) {
  const { issueId, ...updates } = payload;

  const result = await linear.updateIssue(issueId, updates);

  if (!result.success) {
    throw new Error('Failed to update issue');
  }

  const issue = await result.issue;
  return {
    id: issue?.id,
    identifier: issue?.identifier,
    title: issue?.title,
  };
}

async function getTeams(linear: LinearClient) {
  const teams = await linear.teams();

  return {
    teams: teams.nodes.map(team => ({
      id: team.id,
      name: team.name,
      key: team.key,
    })),
  };
}

async function getProjects(linear: LinearClient, payload: any) {
  const { teamId, state } = payload;

  const filter: any = {};
  if (teamId) filter.accessibleTeams = { id: { eq: teamId } };
  if (state) filter.state = { eq: state };

  const projects = await linear.projects({
    first: 50,
    filter: Object.keys(filter).length > 0 ? filter : undefined,
  });

  return {
    projects: projects.nodes.map(project => ({
      id: project.id,
      name: project.name,
      state: project.state,
      progress: project.progress,
      url: project.url,
    })),
  };
}
```

## Expo/React Native Client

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
    },
  }
);
```

### Linear API Wrapper

```typescript
// lib/linear.ts
import { supabase } from './supabase';

interface Issue {
  id: string;
  identifier: string;
  title: string;
  description?: string;
  priority: number;
  priorityLabel: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

interface Team {
  id: string;
  name: string;
  key: string;
}

interface Project {
  id: string;
  name: string;
  state: string;
  progress: number;
  url: string;
}

async function callLinearProxy<T>(action: string, payload?: any): Promise<T> {
  const { data, error } = await supabase.functions.invoke('linear-proxy', {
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

export const linear = {
  // Issues
  async getIssues(options?: {
    teamId?: string;
    state?: 'backlog' | 'unstarted' | 'started' | 'completed' | 'canceled';
    assigneeId?: string;
    first?: number;
  }): Promise<{ issues: Issue[]; pageInfo: any }> {
    return callLinearProxy('getIssues', options);
  },

  async createIssue(data: {
    teamId: string;
    title: string;
    description?: string;
    priority?: number;
    assigneeId?: string;
    labelIds?: string[];
  }): Promise<{ id: string; identifier: string; title: string; url: string }> {
    return callLinearProxy('createIssue', data);
  },

  async updateIssue(
    issueId: string,
    updates: {
      title?: string;
      description?: string;
      priority?: number;
      stateId?: string;
      assigneeId?: string | null;
    }
  ): Promise<{ id: string; identifier: string; title: string }> {
    return callLinearProxy('updateIssue', { issueId, ...updates });
  },

  // Teams
  async getTeams(): Promise<{ teams: Team[] }> {
    return callLinearProxy('getTeams');
  },

  // Projects
  async getProjects(options?: {
    teamId?: string;
    state?: string;
  }): Promise<{ projects: Project[] }> {
    return callLinearProxy('getProjects', options);
  },
};
```

### React Native Components

```tsx
// components/IssueList.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { linear } from '../lib/linear';

interface Issue {
  id: string;
  identifier: string;
  title: string;
  priorityLabel: string;
}

export function IssueList({ teamId }: { teamId: string }) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadIssues();
  }, [teamId]);

  async function loadIssues() {
    try {
      setLoading(true);
      setError(null);
      const { issues } = await linear.getIssues({ teamId, state: 'started' });
      setIssues(issues);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load issues');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <ActivityIndicator />;
  }

  if (error) {
    return <Text style={{ color: 'red' }}>{error}</Text>;
  }

  return (
    <FlatList
      data={issues}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <TouchableOpacity style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#eee' }}>
          <Text style={{ fontWeight: '600' }}>{item.identifier}</Text>
          <Text>{item.title}</Text>
          <Text style={{ color: '#666', fontSize: 12 }}>{item.priorityLabel}</Text>
        </TouchableOpacity>
      )}
      refreshing={loading}
      onRefresh={loadIssues}
    />
  );
}
```

```tsx
// components/CreateIssueForm.tsx
import React, { useState } from 'react';
import { View, TextInput, Button, Alert } from 'react-native';
import { linear } from '../lib/linear';

export function CreateIssueForm({
  teamId,
  onSuccess,
}: {
  teamId: string;
  onSuccess?: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!title.trim()) {
      Alert.alert('Error', 'Title is required');
      return;
    }

    try {
      setLoading(true);
      const result = await linear.createIssue({
        teamId,
        title: title.trim(),
        description: description.trim() || undefined,
      });

      Alert.alert('Success', `Created issue ${result.identifier}`);
      setTitle('');
      setDescription('');
      onSuccess?.();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create issue');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ padding: 16, gap: 12 }}>
      <TextInput
        placeholder="Issue title"
        value={title}
        onChangeText={setTitle}
        style={{
          borderWidth: 1,
          borderColor: '#ddd',
          padding: 12,
          borderRadius: 8,
        }}
      />
      <TextInput
        placeholder="Description (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        style={{
          borderWidth: 1,
          borderColor: '#ddd',
          padding: 12,
          borderRadius: 8,
          height: 100,
        }}
      />
      <Button
        title={loading ? 'Creating...' : 'Create Issue'}
        onPress={handleSubmit}
        disabled={loading}
      />
    </View>
  );
}
```

### React Query Integration

```typescript
// hooks/useLinear.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { linear } from '../lib/linear';

export function useIssues(teamId: string, state?: string) {
  return useQuery({
    queryKey: ['linear', 'issues', teamId, state],
    queryFn: () => linear.getIssues({ teamId, state: state as any }),
  });
}

export function useTeams() {
  return useQuery({
    queryKey: ['linear', 'teams'],
    queryFn: () => linear.getTeams(),
  });
}

export function useProjects(teamId?: string) {
  return useQuery({
    queryKey: ['linear', 'projects', teamId],
    queryFn: () => linear.getProjects({ teamId }),
  });
}

export function useCreateIssue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: linear.createIssue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['linear', 'issues'] });
    },
  });
}

export function useUpdateIssue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ issueId, updates }: { issueId: string; updates: any }) =>
      linear.updateIssue(issueId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['linear', 'issues'] });
    },
  });
}
```

```tsx
// Using hooks in components
import { useIssues, useCreateIssue } from '../hooks/useLinear';

function MyIssues({ teamId }: { teamId: string }) {
  const { data, isLoading, error, refetch } = useIssues(teamId, 'started');
  const createIssue = useCreateIssue();

  async function handleCreate() {
    try {
      await createIssue.mutateAsync({
        teamId,
        title: 'New issue from mobile',
      });
      // Query automatically invalidated and refetched
    } catch (err) {
      console.error(err);
    }
  }

  // Render...
}
```

## Authentication Pattern

For user-specific data, pass the user context:

```typescript
// Edge function with user auth
serve(async (req) => {
  // Get user from Supabase auth
  const authHeader = req.headers.get('Authorization');
  const { data: { user } } = await supabaseAdmin.auth.getUser(
    authHeader?.replace('Bearer ', '')
  );

  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  // Get user's Linear API key from your database
  const { data: settings } = await supabaseAdmin
    .from('user_settings')
    .select('linear_api_key')
    .eq('user_id', user.id)
    .single();

  if (!settings?.linear_api_key) {
    return new Response(
      JSON.stringify({ error: 'Linear not connected' }),
      { status: 400, headers: corsHeaders }
    );
  }

  const linear = new LinearClient({
    apiKey: settings.linear_api_key,
  });

  // Handle request with user's Linear client...
});
```

## Testing Locally

```bash
# Start Supabase locally
supabase start

# Set secrets for local development
supabase secrets set LINEAR_API_KEY=lin_api_xxxxxxxxxxxxx

# Serve functions locally
supabase functions serve linear-proxy --env-file .env.local

# Test the function
curl -X POST http://localhost:54321/functions/v1/linear-proxy \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{"action": "getTeams"}'
```

## Deploy

```bash
# Deploy to Supabase
supabase functions deploy linear-proxy

# Verify secrets are set in dashboard
# Settings > Edge Functions > Secrets
```

## Tips

1. **Cache responses**: Cache team/project lists that change infrequently
2. **Batch operations**: Combine multiple operations when possible
3. **Error boundaries**: Wrap Linear calls in error boundaries in React Native
4. **Offline support**: Queue issue creation for offline scenarios
5. **Rate limiting**: Implement client-side rate limiting for mobile apps
6. **Logging**: Log all Linear API calls for debugging
