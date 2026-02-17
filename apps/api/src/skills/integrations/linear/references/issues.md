# Linear Issues Reference

Complete guide to managing issues with the Linear SDK.

## Issue Response Structure

```typescript
interface Issue {
  id: string;
  identifier: string;        // e.g., "ENG-123"
  title: string;
  description?: string;
  priority: number;          // 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
  priorityLabel: string;     // "Urgent", "High", "Medium", "Low", "No priority"
  estimate?: number;         // Story points
  sortOrder: number;
  startedAt?: Date;
  completedAt?: Date;
  canceledAt?: Date;
  autoClosedAt?: Date;
  autoArchivedAt?: Date;
  dueDate?: string;          // ISO date string
  trashed?: boolean;
  snoozedUntilAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date;
  number: number;
  url: string;               // Direct link to issue
  branchName: string;        // Git branch name suggestion

  // Relations (fetch separately)
  state: WorkflowState;
  team: Team;
  creator?: User;
  assignee?: User;
  project?: Project;
  cycle?: Cycle;
  parent?: Issue;
  labels: IssueLabel[];
  comments: Comment[];
  attachments: Attachment[];
  children: Issue[];
}

interface WorkflowState {
  id: string;
  name: string;              // "Backlog", "In Progress", "Done", etc.
  color: string;
  type: 'backlog' | 'unstarted' | 'started' | 'completed' | 'canceled';
  position: number;
}
```

## Fetching Issues

### List All Issues

```typescript
import { linear } from '@/lib/linear';

// Get all issues (paginated, default 50)
const issuesConnection = await linear.issues();
const issues = issuesConnection.nodes;

// Access pagination info
console.log(`Fetched ${issues.length} issues`);
console.log(`Has more: ${issuesConnection.pageInfo.hasNextPage}`);
```

### Fetch Single Issue

```typescript
// By ID
const issue = await linear.issue('issue-uuid-here');
console.log(issue.identifier, issue.title);

// Access related data
const state = await issue.state;
const assignee = await issue.assignee;
const team = await issue.team;
const labels = await issue.labels();
const comments = await issue.comments();
```

### Filter Issues

```typescript
import { LinearDocument } from '@linear/sdk';

// Filter by team
const teamIssues = await linear.issues({
  filter: {
    team: { id: { eq: 'team-id' } },
  },
});

// Filter by state type
const inProgressIssues = await linear.issues({
  filter: {
    state: { type: { eq: 'started' } },
  },
});

// Filter by assignee
const myIssues = await linear.issues({
  filter: {
    assignee: { id: { eq: 'user-id' } },
  },
});

// Filter by priority (1 = Urgent, 2 = High, 3 = Medium, 4 = Low)
const urgentIssues = await linear.issues({
  filter: {
    priority: { lte: 2 }, // Urgent or High
  },
});

// Filter by label
const bugIssues = await linear.issues({
  filter: {
    labels: { name: { eq: 'Bug' } },
  },
});

// Filter by project
const projectIssues = await linear.issues({
  filter: {
    project: { id: { eq: 'project-id' } },
  },
});

// Filter by cycle
const sprintIssues = await linear.issues({
  filter: {
    cycle: { id: { eq: 'cycle-id' } },
  },
});

// Filter by due date
const overdueIssues = await linear.issues({
  filter: {
    dueDate: { lt: new Date().toISOString().split('T')[0] },
  },
});

// Combine multiple filters
const filteredIssues = await linear.issues({
  filter: {
    and: [
      { team: { id: { eq: 'team-id' } } },
      { state: { type: { in: ['started', 'unstarted'] } } },
      { priority: { lte: 2 } },
    ],
  },
});
```

### Search Issues

```typescript
// Full-text search
const searchResults = await linear.searchIssues('payment bug');

for (const result of searchResults.nodes) {
  console.log(result.identifier, result.title);
}
```

### Order Issues

```typescript
import { LinearDocument } from '@linear/sdk';

// Order by updated date
const recentlyUpdated = await linear.issues({
  orderBy: LinearDocument.PaginationOrderBy.UpdatedAt,
});

// Order by created date (default)
const newest = await linear.issues({
  orderBy: LinearDocument.PaginationOrderBy.CreatedAt,
});
```

## Pagination

### Basic Pagination

```typescript
// First page
const page1 = await linear.issues({ first: 25 });

// Next page using cursor
if (page1.pageInfo.hasNextPage) {
  const page2 = await linear.issues({
    first: 25,
    after: page1.pageInfo.endCursor,
  });
}

// Or use fetchNext helper
const page2 = await page1.fetchNext();
```

### Iterate All Issues

```typescript
async function* getAllIssues() {
  let hasNextPage = true;
  let cursor: string | undefined;

  while (hasNextPage) {
    const connection = await linear.issues({
      first: 50,
      after: cursor,
    });

    for (const issue of connection.nodes) {
      yield issue;
    }

    hasNextPage = connection.pageInfo.hasNextPage;
    cursor = connection.pageInfo.endCursor;
  }
}

// Usage
for await (const issue of getAllIssues()) {
  console.log(issue.identifier, issue.title);
}
```

## Creating Issues

### Basic Issue Creation

```typescript
const issuePayload = await linear.createIssue({
  teamId: 'team-id',
  title: 'Implement user authentication',
  description: 'Add login/signup functionality with OAuth support',
});

if (issuePayload.success) {
  const issue = await issuePayload.issue;
  console.log(`Created: ${issue?.identifier} - ${issue?.title}`);
  console.log(`URL: ${issue?.url}`);
}
```

### Create Issue with All Options

```typescript
const issuePayload = await linear.createIssue({
  // Required
  teamId: 'team-id',
  title: 'Fix payment processing bug',

  // Optional content
  description: 'Users are seeing errors when...',
  descriptionData: '{"type":"doc",...}', // ProseMirror JSON

  // Assignment
  assigneeId: 'user-id',

  // Categorization
  stateId: 'state-id',           // Workflow state
  priority: 1,                    // 1=Urgent, 2=High, 3=Medium, 4=Low
  labelIds: ['label-id-1', 'label-id-2'],

  // Planning
  projectId: 'project-id',
  projectMilestoneId: 'milestone-id',
  cycleId: 'cycle-id',
  estimate: 3,                    // Story points
  dueDate: '2025-02-15',          // ISO date

  // Hierarchy
  parentId: 'parent-issue-id',    // Create as sub-issue

  // SLA
  slaBreachesAt: new Date('2025-02-01'),
});
```

### Create Sub-Issue

```typescript
const subIssue = await linear.createIssue({
  teamId: 'team-id',
  title: 'Subtask: Write unit tests',
  parentId: 'parent-issue-id',
});
```

## Updating Issues

### Basic Update

```typescript
const updatePayload = await linear.updateIssue('issue-id', {
  title: 'Updated title',
  description: 'Updated description',
});

if (updatePayload.success) {
  console.log('Issue updated successfully');
}
```

### Update State (Move Issue)

```typescript
// First, get the target state
const team = await linear.team('team-id');
const states = await team.states();
const doneState = states.nodes.find(s => s.name === 'Done');

if (doneState) {
  await linear.updateIssue('issue-id', {
    stateId: doneState.id,
  });
}
```

### Assign Issue

```typescript
// Assign to user
await linear.updateIssue('issue-id', {
  assigneeId: 'user-id',
});

// Unassign
await linear.updateIssue('issue-id', {
  assigneeId: null,
});
```

### Update Priority

```typescript
// Set to Urgent (1)
await linear.updateIssue('issue-id', {
  priority: 1,
});

// Priority values:
// 0 = No priority
// 1 = Urgent
// 2 = High
// 3 = Medium
// 4 = Low
```

### Add to Project/Cycle

```typescript
// Add to project
await linear.updateIssue('issue-id', {
  projectId: 'project-id',
});

// Add to cycle/sprint
await linear.updateIssue('issue-id', {
  cycleId: 'cycle-id',
});

// Remove from project
await linear.updateIssue('issue-id', {
  projectId: null,
});
```

### Update Labels

```typescript
// Replace all labels
await linear.updateIssue('issue-id', {
  labelIds: ['label-1', 'label-2'],
});

// Add label (need to include existing labels)
const issue = await linear.issue('issue-id');
const existingLabels = await issue.labels();
const existingLabelIds = existingLabels.nodes.map(l => l.id);

await linear.updateIssue('issue-id', {
  labelIds: [...existingLabelIds, 'new-label-id'],
});
```

### Set Due Date

```typescript
// Set due date
await linear.updateIssue('issue-id', {
  dueDate: '2025-03-01',
});

// Clear due date
await linear.updateIssue('issue-id', {
  dueDate: null,
});
```

### Set Estimate

```typescript
await linear.updateIssue('issue-id', {
  estimate: 5, // Story points
});
```

## Deleting Issues

```typescript
// Archive (soft delete)
await linear.archiveIssue('issue-id');

// Permanent delete
const deletePayload = await linear.deleteIssue('issue-id');
if (deletePayload.success) {
  console.log('Issue deleted');
}
```

## Working with Issue Relations

### Get Parent Issue

```typescript
const issue = await linear.issue('issue-id');
const parent = await issue.parent;
if (parent) {
  console.log(`Parent: ${parent.identifier}`);
}
```

### Get Sub-Issues (Children)

```typescript
const issue = await linear.issue('issue-id');
const children = await issue.children();
for (const child of children.nodes) {
  console.log(`Child: ${child.identifier} - ${child.title}`);
}
```

### Get Related Issues

```typescript
const issue = await linear.issue('issue-id');
const relations = await issue.relations();
for (const relation of relations.nodes) {
  const relatedIssue = await relation.relatedIssue;
  console.log(`Related: ${relatedIssue.identifier} (${relation.type})`);
}
```

## API Route Example

```typescript
// app/api/issues/route.ts
import { linear } from '@/lib/linear';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const teamId = searchParams.get('teamId');
  const status = searchParams.get('status');

  try {
    const filter: any = {};

    if (teamId) {
      filter.team = { id: { eq: teamId } };
    }

    if (status) {
      filter.state = { type: { eq: status } };
    }

    const issues = await linear.issues({
      first: 50,
      filter: Object.keys(filter).length > 0 ? filter : undefined,
    });

    return NextResponse.json({
      issues: issues.nodes.map(issue => ({
        id: issue.id,
        identifier: issue.identifier,
        title: issue.title,
        priority: issue.priorityLabel,
        url: issue.url,
      })),
      pageInfo: issues.pageInfo,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch issues' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { teamId, title, description, priority, assigneeId } = await request.json();

    const payload = await linear.createIssue({
      teamId,
      title,
      description,
      priority,
      assigneeId,
    });

    if (!payload.success) {
      return NextResponse.json(
        { error: 'Failed to create issue' },
        { status: 400 }
      );
    }

    const issue = await payload.issue;
    return NextResponse.json({
      id: issue?.id,
      identifier: issue?.identifier,
      url: issue?.url,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create issue' },
      { status: 500 }
    );
  }
}
```

## Server Action Example

```typescript
// actions/issues.ts
'use server';

import { linear } from '@/lib/linear';
import { revalidatePath } from 'next/cache';

export async function createIssue(formData: FormData) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const teamId = formData.get('teamId') as string;
  const priority = parseInt(formData.get('priority') as string) || 0;

  const payload = await linear.createIssue({
    teamId,
    title,
    description,
    priority,
  });

  if (!payload.success) {
    throw new Error('Failed to create issue');
  }

  const issue = await payload.issue;
  revalidatePath('/issues');

  return {
    id: issue?.id,
    identifier: issue?.identifier,
    url: issue?.url,
  };
}

export async function updateIssueStatus(issueId: string, stateId: string) {
  const payload = await linear.updateIssue(issueId, { stateId });

  if (!payload.success) {
    throw new Error('Failed to update issue');
  }

  revalidatePath('/issues');
}

export async function assignIssue(issueId: string, assigneeId: string | null) {
  const payload = await linear.updateIssue(issueId, { assigneeId });

  if (!payload.success) {
    throw new Error('Failed to assign issue');
  }

  revalidatePath('/issues');
}
```

## Error Handling

```typescript
import { LinearError, InvalidInputLinearError } from '@linear/sdk';

async function safeCreateIssue(data: CreateIssueInput) {
  try {
    const payload = await linear.createIssue(data);

    if (!payload.success) {
      // Check payload for error info
      console.error('Create failed');
      return null;
    }

    return await payload.issue;
  } catch (error) {
    if (error instanceof InvalidInputLinearError) {
      // Validation error - invalid input data
      console.error('Invalid input:', error.message);
      // Access specific field errors if available
    } else if (error instanceof LinearError) {
      // API error
      console.error('API error:', error.message);
      console.error('Status:', error.status);
      console.error('Query:', error.query);
    } else {
      // Network or other error
      console.error('Unexpected error:', error);
    }
    throw error;
  }
}
```

## Tips

1. **Use identifiers for display**: Show `issue.identifier` (e.g., "ENG-123") to users, not UUIDs
2. **Branch names**: Use `issue.branchName` for git integrations
3. **Batch operations**: Use the SDK's built-in pagination helpers instead of manual cursor management
4. **Filter early**: Use filters in the API call rather than filtering in JavaScript
5. **Cache states**: Workflow states rarely change - cache them to avoid repeated fetches
6. **Sub-issues**: Use parent/child relationships for breaking down work
