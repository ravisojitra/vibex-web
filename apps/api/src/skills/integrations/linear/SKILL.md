---
name: linear
description: Project management and issue tracking API. Use for creating issues, managing projects, tracking sprints/cycles, syncing tasks, and integrating with Linear workflows.
category: integration
requires: LINEAR_API_KEY or LINEAR_ACCESS_TOKEN
tags: [project-management, issue-tracking, agile, sprint, tasks, tickets]
scripts:
  - file: test-api-key.js
    description: Verify API key/token and check organization/team access
    trigger: preflight
---

# Linear Project Management Integration

Linear is a modern project management tool built for software teams. This integration allows you to manage issues, projects, cycles (sprints), and more programmatically.

## Pre-flight Check

Before writing any code, verify your API key works:

```bash
node .skills/integrations/linear/scripts/test-api-key.js
```

---

## Quick Start

Install the SDK:
```bash
npm install @linear/sdk
```

## Initialize Client

```typescript
// lib/linear.ts
import { LinearClient } from '@linear/sdk';

// Works with either LINEAR_API_KEY or LINEAR_ACCESS_TOKEN
export const linear = new LinearClient({
  apiKey: process.env.LINEAR_API_KEY,
  accessToken: process.env.LINEAR_ACCESS_TOKEN,
});
```

**Authentication Options:**
- `LINEAR_API_KEY`: Personal API key from Linear Settings > API > Personal API keys
- `LINEAR_ACCESS_TOKEN`: OAuth access token for user-connected integrations

---

## Core Methods Overview

### 1. Issues - Task Management

Create, update, and track issues.

```typescript
import { linear } from '@/lib/linear';

// List issues
const issues = await linear.issues();
for (const issue of issues.nodes) {
  console.log(`${issue.identifier}: ${issue.title}`);
}

// Get single issue
const issue = await linear.issue('issue-id');
console.log(issue.title, issue.priorityLabel);

// Create issue
const payload = await linear.createIssue({
  teamId: 'team-id',
  title: 'Implement user authentication',
  description: 'Add login/signup with OAuth support',
  priority: 2, // High priority
});

if (payload.success) {
  const newIssue = await payload.issue;
  console.log(`Created: ${newIssue?.identifier} - ${newIssue?.url}`);
}

// Update issue
await linear.updateIssue('issue-id', {
  stateId: 'done-state-id',
  assigneeId: 'user-id',
});
```

**Issue Response Structure:**
```typescript
interface Issue {
  id: string;
  identifier: string;        // e.g., "ENG-123"
  title: string;
  description?: string;
  priority: number;          // 0=None, 1=Urgent, 2=High, 3=Medium, 4=Low
  priorityLabel: string;
  estimate?: number;         // Story points
  dueDate?: string;
  url: string;
  branchName: string;        // Git branch suggestion
  createdAt: Date;
  updatedAt: Date;
  // Relations
  state: WorkflowState;
  team: Team;
  assignee?: User;
  labels: IssueLabel[];
  project?: Project;
  cycle?: Cycle;
}
```

### 2. Teams - Organization Structure

```typescript
// List all teams
const teams = await linear.teams();
for (const team of teams.nodes) {
  console.log(`${team.name} (${team.key}): ${team.issueCount} issues`);
}

// Get team with details
const team = await linear.team('team-id');
const members = await team.members();
const states = await team.states(); // Workflow states
const labels = await team.labels();
```

**Team Response Structure:**
```typescript
interface Team {
  id: string;
  name: string;
  key: string;               // e.g., "ENG"
  description?: string;
  icon?: string;
  color?: string;
  issueCount: number;
  private: boolean;
  timezone?: string;
  cyclesEnabled: boolean;
  upcomingCycleCount: number;
}
```

### 3. Projects - Larger Initiatives

```typescript
// List projects
const projects = await linear.projects();
for (const project of projects.nodes) {
  console.log(`${project.name}: ${project.progress}% complete`);
}

// Create project
const payload = await linear.createProject({
  name: 'Q1 Mobile App Launch',
  teamIds: ['team-id'],
  description: 'Ship iOS and Android apps',
  targetDate: '2025-03-31',
  leadId: 'user-id',
});

// Update project state
await linear.updateProject('project-id', {
  state: 'started', // 'planned' | 'started' | 'paused' | 'completed' | 'canceled'
});

// Add issue to project
await linear.updateIssue('issue-id', {
  projectId: 'project-id',
});
```

**Project Response Structure:**
```typescript
interface Project {
  id: string;
  name: string;
  description?: string;
  state: 'planned' | 'started' | 'paused' | 'completed' | 'canceled';
  progress: number;          // 0-100
  scope: number;             // Total issue count
  targetDate?: string;
  startDate?: string;
  url: string;
  lead?: User;
  teams: Team[];
}
```

### 4. Users - Team Members

```typescript
// Get current user (authenticated user)
const me = await linear.viewer;
console.log(`Logged in as: ${me.name} (${me.email})`);

// Get my assigned issues
const myIssues = await me.assignedIssues();

// List all users in organization
const users = await linear.users();
for (const user of users.nodes) {
  console.log(`${user.name}: ${user.email}`);
}
```

**User Response Structure:**
```typescript
interface User {
  id: string;
  name: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  admin: boolean;
  active: boolean;
  guest: boolean;
  createdAt: Date;
}
```

### 5. Comments - Discussion

```typescript
// Add comment to issue
const payload = await linear.createComment({
  issueId: 'issue-id',
  body: 'This is ready for review. CC @designer',
});

// Get comments on an issue
const issue = await linear.issue('issue-id');
const comments = await issue.comments();
for (const comment of comments.nodes) {
  const user = await comment.user;
  console.log(`${user.name}: ${comment.body}`);
}

// Update comment
await linear.updateComment('comment-id', {
  body: 'Updated comment text',
});

// Delete comment
await linear.deleteComment('comment-id');
```

### 6. Labels - Categorization

```typescript
// List labels for a team
const team = await linear.team('team-id');
const labels = await team.labels();
for (const label of labels.nodes) {
  console.log(`${label.name} (${label.color})`);
}

// Create label
const payload = await linear.createIssueLabel({
  teamId: 'team-id',
  name: 'Critical Bug',
  color: '#FF0000',
});

// Add labels to issue
await linear.updateIssue('issue-id', {
  labelIds: ['label-1', 'label-2'],
});
```

### 7. Cycles (Sprints) - Time-boxed Iterations

```typescript
// List cycles for a team
const team = await linear.team('team-id');
const cycles = await team.cycles();
for (const cycle of cycles.nodes) {
  console.log(`Cycle ${cycle.number}: ${cycle.startsAt} - ${cycle.endsAt}`);
  console.log(`Progress: ${cycle.progress}%`);
}

// Get active cycle
const activeCycles = await team.activeCycle;

// Create cycle
const payload = await linear.createCycle({
  teamId: 'team-id',
  name: 'Sprint 24',
  startsAt: '2025-01-13',
  endsAt: '2025-01-27',
});

// Add issue to cycle
await linear.updateIssue('issue-id', {
  cycleId: 'cycle-id',
});
```

**Cycle Response Structure:**
```typescript
interface Cycle {
  id: string;
  name?: string;
  number: number;
  startsAt: Date;
  endsAt: Date;
  completedAt?: Date;
  progress: number;          // 0-100
  scope: number;             // Total issue count
  completedScopeHistory: number[];
  team: Team;
}
```

### 8. Roadmaps & Milestones

```typescript
// Get roadmaps
const roadmaps = await linear.roadmaps();

// Get project milestones
const project = await linear.project('project-id');
const milestones = await project.projectMilestones();

// Create milestone
const payload = await linear.createProjectMilestone({
  projectId: 'project-id',
  name: 'Beta Release',
  targetDate: '2025-02-15',
});

// Assign issue to milestone
await linear.updateIssue('issue-id', {
  projectMilestoneId: 'milestone-id',
});
```

### 9. Workflow States

```typescript
// Get workflow states for a team
const team = await linear.team('team-id');
const states = await team.states();

for (const state of states.nodes) {
  console.log(`${state.name} (${state.type}): ${state.color}`);
}

// State types: 'backlog' | 'unstarted' | 'started' | 'completed' | 'canceled'

// Move issue to a state
const doneState = states.nodes.find(s => s.name === 'Done');
await linear.updateIssue('issue-id', {
  stateId: doneState?.id,
});
```

---

## Pagination

Linear uses cursor-based pagination:

```typescript
// First page
const page1 = await linear.issues({ first: 50 });

// Check for more pages
if (page1.pageInfo.hasNextPage) {
  // Get next page
  const page2 = await linear.issues({
    first: 50,
    after: page1.pageInfo.endCursor,
  });

  // Or use helper method
  const page2Alt = await page1.fetchNext();
}

// Iterate all issues
let hasMore = true;
let cursor: string | undefined;

while (hasMore) {
  const connection = await linear.issues({ first: 50, after: cursor });
  for (const issue of connection.nodes) {
    console.log(issue.identifier);
  }
  hasMore = connection.pageInfo.hasNextPage;
  cursor = connection.pageInfo.endCursor;
}
```

---

## Filtering & Searching

```typescript
// Filter issues
const filteredIssues = await linear.issues({
  filter: {
    team: { id: { eq: 'team-id' } },
    state: { type: { in: ['started', 'unstarted'] } },
    priority: { lte: 2 }, // Urgent or High
    assignee: { id: { eq: 'user-id' } },
  },
});

// Search issues
const searchResults = await linear.searchIssues('payment bug');
for (const issue of searchResults.nodes) {
  console.log(`${issue.identifier}: ${issue.title}`);
}

// Search projects
const projectResults = await linear.searchProjects('mobile');
```

---

## Error Handling

```typescript
import { LinearError, InvalidInputLinearError } from '@linear/sdk';

try {
  await linear.createIssue({
    teamId: 'team-id',
    title: 'New issue',
  });
} catch (error) {
  if (error instanceof InvalidInputLinearError) {
    // Validation error - invalid input
    console.error('Invalid input:', error.message);
  } else if (error instanceof LinearError) {
    // API error
    console.error('API error:', error.message);
    console.error('Status:', error.status);
    console.error('Query:', error.query);
  } else {
    // Network or other error
    throw error;
  }
}
```

---

## Common Use Cases

### Bug Tracking System

```typescript
// actions/bugs.ts
'use server';

import { linear } from '@/lib/linear';

export async function reportBug(formData: FormData) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const severity = formData.get('severity') as string;

  // Map severity to priority
  const priorityMap: Record<string, number> = {
    critical: 1,
    high: 2,
    medium: 3,
    low: 4,
  };

  const payload = await linear.createIssue({
    teamId: process.env.LINEAR_ENGINEERING_TEAM_ID!,
    title: `[Bug] ${title}`,
    description,
    priority: priorityMap[severity] || 3,
    labelIds: [process.env.LINEAR_BUG_LABEL_ID!],
  });

  const issue = await payload.issue;
  return { identifier: issue?.identifier, url: issue?.url };
}
```

### Sprint Dashboard

```typescript
// app/api/sprint/route.ts
import { linear } from '@/lib/linear';
import { NextResponse } from 'next/server';

export async function GET() {
  const team = await linear.team(process.env.LINEAR_TEAM_ID!);
  const activeCycle = await team.activeCycle;

  if (!activeCycle) {
    return NextResponse.json({ error: 'No active sprint' }, { status: 404 });
  }

  const issues = await linear.issues({
    filter: { cycle: { id: { eq: activeCycle.id } } },
  });

  const stats = {
    name: activeCycle.name || `Sprint ${activeCycle.number}`,
    progress: activeCycle.progress,
    startsAt: activeCycle.startsAt,
    endsAt: activeCycle.endsAt,
    total: issues.nodes.length,
    completed: 0,
    inProgress: 0,
    todo: 0,
  };

  for (const issue of issues.nodes) {
    const state = await issue.state;
    if (state.type === 'completed') stats.completed++;
    else if (state.type === 'started') stats.inProgress++;
    else stats.todo++;
  }

  return NextResponse.json(stats);
}
```

### Slack/Discord Notifications

```typescript
// Webhook handler for notifications
export async function handleLinearWebhook(payload: any) {
  const { action, type, data } = payload;

  if (type === 'Issue' && action === 'create') {
    // New issue created
    await sendSlackMessage({
      text: `New issue: ${data.identifier} - ${data.title}`,
      url: data.url,
    });
  }

  if (type === 'Issue' && action === 'update') {
    const { updatedFrom } = payload;

    // Issue completed
    if (data.state?.type === 'completed' && updatedFrom?.stateId) {
      await sendSlackMessage({
        text: `Issue completed: ${data.identifier}`,
        url: data.url,
      });
    }
  }
}
```

---

## Server Actions Pattern

```typescript
// actions/linear.ts
'use server';

import { linear } from '@/lib/linear';
import { revalidatePath } from 'next/cache';

export async function createIssue(formData: FormData) {
  const payload = await linear.createIssue({
    teamId: formData.get('teamId') as string,
    title: formData.get('title') as string,
    description: formData.get('description') as string,
    priority: parseInt(formData.get('priority') as string) || 0,
  });

  if (!payload.success) {
    throw new Error('Failed to create issue');
  }

  revalidatePath('/issues');
  const issue = await payload.issue;
  return { id: issue?.id, identifier: issue?.identifier };
}

export async function updateIssueState(issueId: string, stateId: string) {
  await linear.updateIssue(issueId, { stateId });
  revalidatePath('/issues');
}

export async function assignIssue(issueId: string, assigneeId: string | null) {
  await linear.updateIssue(issueId, { assigneeId });
  revalidatePath('/issues');
}
```

---

## Available References

| Reference | Description |
|-----------|-------------|
| `references/issues.md` | Detailed issue operations, filtering, searching, state transitions |
| `references/projects.md` | Project management, milestones, project updates |
| `references/webhooks.md` | Webhook setup, signature verification, event handling |
| `references/supabase-edge.md` | Edge function pattern for Expo mobile apps |

## Available Scripts

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/test-api-key.js` | Verify API key and check org/team access | **Before writing any code** |

## Important Notes

- **Rate limits**: 1,500 requests/hour per user, 250,000 complexity points/hour
- **API key format**: Keys start with `lin_api_`
- **Pagination**: Default page size is 50, max is 250
- **GraphQL**: The SDK wraps a GraphQL API - all operations return typed models
- **Relations**: Related data (assignee, state, etc.) requires separate fetches
- **Identifiers**: Use `issue.identifier` (e.g., "ENG-123") for display, `issue.id` (UUID) for API calls
- **Branch names**: `issue.branchName` provides git branch name suggestions
- **Credits**: Linear doesn't have a credit system - just rate limits
- **Webhooks**: Use for real-time updates instead of polling
