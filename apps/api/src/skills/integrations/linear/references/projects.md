# Linear Projects Reference

Complete guide to managing projects, milestones, and project updates with the Linear SDK.

## Project Response Structure

```typescript
interface Project {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  color: string;
  state: 'planned' | 'started' | 'paused' | 'completed' | 'canceled';
  progress: number;              // 0-100 percentage
  scope: number;                 // Total issue count
  slugId: string;
  url: string;
  targetDate?: string;           // ISO date
  startDate?: string;            // ISO date
  startedAt?: Date;
  completedAt?: Date;
  canceledAt?: Date;
  autoArchivedAt?: Date;
  sortOrder: number;
  issueCountHistory: number[];
  completedIssueCountHistory: number[];
  scopeHistory: number[];
  completedScopeHistory: number[];
  inProgressScopeHistory: number[];
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date;

  // Relations (fetch separately)
  lead?: User;
  members: User[];
  teams: Team[];
  issues: Issue[];
  projectMilestones: ProjectMilestone[];
  projectUpdates: ProjectUpdate[];
}

interface ProjectMilestone {
  id: string;
  name: string;
  description?: string;
  targetDate?: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date;
}

interface ProjectUpdate {
  id: string;
  body: string;
  health: 'onTrack' | 'atRisk' | 'offTrack';
  createdAt: Date;
  updatedAt: Date;
  editedAt?: Date;
  user: User;
}
```

## Fetching Projects

### List All Projects

```typescript
import { linear } from '@/lib/linear';

// Get all projects (paginated)
const projectsConnection = await linear.projects();
const projects = projectsConnection.nodes;

for (const project of projects) {
  console.log(`${project.name}: ${project.progress}% complete`);
}
```

### Fetch Single Project

```typescript
const project = await linear.project('project-id');
console.log(project.name, project.state, project.progress);

// Access related data
const lead = await project.lead;
const teams = await project.teams();
const issues = await project.issues();
const milestones = await project.projectMilestones();
const updates = await project.projectUpdates();
```

### Filter Projects

```typescript
// Filter by state
const activeProjects = await linear.projects({
  filter: {
    state: { in: ['planned', 'started'] },
  },
});

// Filter by team
const teamProjects = await linear.projects({
  filter: {
    accessibleTeams: { id: { eq: 'team-id' } },
  },
});

// Filter by lead
const myProjects = await linear.projects({
  filter: {
    lead: { id: { eq: 'user-id' } },
  },
});

// Filter by health status (from latest update)
const atRiskProjects = await linear.projects({
  filter: {
    health: { eq: 'atRisk' },
  },
});

// Projects with upcoming target dates
const upcomingProjects = await linear.projects({
  filter: {
    targetDate: {
      gte: new Date().toISOString().split('T')[0],
      lte: '2025-06-01',
    },
  },
});
```

### Search Projects

```typescript
const searchResults = await linear.searchProjects('mobile app');

for (const project of searchResults.nodes) {
  console.log(project.name, project.state);
}
```

## Creating Projects

### Basic Project Creation

```typescript
const payload = await linear.createProject({
  name: 'Q1 Mobile App Launch',
  teamIds: ['team-id-1', 'team-id-2'],
});

if (payload.success) {
  const project = await payload.project;
  console.log(`Created project: ${project?.name}`);
  console.log(`URL: ${project?.url}`);
}
```

### Create Project with All Options

```typescript
const payload = await linear.createProject({
  // Required
  name: 'Website Redesign',
  teamIds: ['team-id'],

  // Optional content
  description: 'Complete overhaul of the marketing website',
  icon: 'rocket',                    // Emoji or icon name
  color: '#6366F1',                  // Hex color

  // State
  state: 'planned',                  // 'planned' | 'started' | 'paused' | 'completed' | 'canceled'

  // Timeline
  startDate: '2025-01-15',
  targetDate: '2025-03-31',

  // Assignment
  leadId: 'user-id',
  memberIds: ['user-id-1', 'user-id-2'],

  // Sorting
  sortOrder: 0,
});
```

## Updating Projects

### Basic Update

```typescript
const payload = await linear.updateProject('project-id', {
  name: 'Updated Project Name',
  description: 'Updated description',
});
```

### Update Project State

```typescript
// Mark as started
await linear.updateProject('project-id', {
  state: 'started',
});

// Mark as completed
await linear.updateProject('project-id', {
  state: 'completed',
});

// Mark as paused
await linear.updateProject('project-id', {
  state: 'paused',
});
```

### Update Timeline

```typescript
await linear.updateProject('project-id', {
  startDate: '2025-02-01',
  targetDate: '2025-04-30',
});
```

### Update Lead and Members

```typescript
// Set project lead
await linear.updateProject('project-id', {
  leadId: 'user-id',
});

// Update members
await linear.updateProject('project-id', {
  memberIds: ['user-1', 'user-2', 'user-3'],
});
```

### Add/Remove Teams

```typescript
// Get current teams
const project = await linear.project('project-id');
const teams = await project.teams();
const currentTeamIds = teams.nodes.map(t => t.id);

// Add a team
await linear.updateProject('project-id', {
  teamIds: [...currentTeamIds, 'new-team-id'],
});

// Remove a team
await linear.updateProject('project-id', {
  teamIds: currentTeamIds.filter(id => id !== 'team-to-remove'),
});
```

## Project Milestones

### List Milestones

```typescript
const project = await linear.project('project-id');
const milestonesConnection = await project.projectMilestones();

for (const milestone of milestonesConnection.nodes) {
  console.log(`${milestone.name} - Target: ${milestone.targetDate}`);
}
```

### Create Milestone

```typescript
const payload = await linear.createProjectMilestone({
  projectId: 'project-id',
  name: 'Beta Release',
  description: 'First beta version available to testers',
  targetDate: '2025-02-15',
});

if (payload.success) {
  const milestone = await payload.projectMilestone;
  console.log(`Created milestone: ${milestone?.name}`);
}
```

### Update Milestone

```typescript
await linear.updateProjectMilestone('milestone-id', {
  name: 'Updated Milestone Name',
  targetDate: '2025-02-28',
});
```

### Delete Milestone

```typescript
await linear.deleteProjectMilestone('milestone-id');
```

### Assign Issue to Milestone

```typescript
// When creating an issue
await linear.createIssue({
  teamId: 'team-id',
  title: 'Implement feature X',
  projectId: 'project-id',
  projectMilestoneId: 'milestone-id',
});

// When updating an issue
await linear.updateIssue('issue-id', {
  projectMilestoneId: 'milestone-id',
});
```

## Project Updates (Status Reports)

### List Project Updates

```typescript
const project = await linear.project('project-id');
const updatesConnection = await project.projectUpdates();

for (const update of updatesConnection.nodes) {
  const user = await update.user;
  console.log(`[${update.health}] ${user.name}: ${update.body}`);
  console.log(`Posted: ${update.createdAt}`);
}
```

### Create Project Update

```typescript
const payload = await linear.createProjectUpdate({
  projectId: 'project-id',
  body: 'This week we completed the authentication flow and started on the dashboard. On track for beta release.',
  health: 'onTrack',  // 'onTrack' | 'atRisk' | 'offTrack'
});

if (payload.success) {
  const update = await payload.projectUpdate;
  console.log(`Update posted with health: ${update?.health}`);
}
```

### Update Project Update

```typescript
await linear.updateProjectUpdate('update-id', {
  body: 'Corrected update text...',
  health: 'atRisk',
});
```

### Delete Project Update

```typescript
await linear.deleteProjectUpdate('update-id');
```

## Working with Project Issues

### Get All Issues in Project

```typescript
const project = await linear.project('project-id');
const issues = await project.issues();

// Filter by state
const completedIssues = issues.nodes.filter(async i => {
  const state = await i.state;
  return state.type === 'completed';
});
```

### Get Project Progress Breakdown

```typescript
const project = await linear.project('project-id');
const issues = await project.issues();

let total = 0;
let completed = 0;
let inProgress = 0;

for (const issue of issues.nodes) {
  total++;
  const state = await issue.state;
  if (state.type === 'completed') completed++;
  if (state.type === 'started') inProgress++;
}

console.log(`Progress: ${completed}/${total} completed, ${inProgress} in progress`);
console.log(`Calculated: ${Math.round((completed / total) * 100)}%`);
console.log(`Linear reports: ${project.progress}%`);
```

### Add Issue to Project

```typescript
await linear.updateIssue('issue-id', {
  projectId: 'project-id',
});
```

### Remove Issue from Project

```typescript
await linear.updateIssue('issue-id', {
  projectId: null,
});
```

## Deleting Projects

```typescript
// Archive (soft delete)
await linear.archiveProject('project-id');

// Permanent delete
const payload = await linear.deleteProject('project-id');
if (payload.success) {
  console.log('Project deleted');
}
```

## API Route Example

```typescript
// app/api/projects/route.ts
import { linear } from '@/lib/linear';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get('state');

  try {
    const filter: any = {};
    if (state) {
      filter.state = { eq: state };
    }

    const projects = await linear.projects({
      first: 50,
      filter: Object.keys(filter).length > 0 ? filter : undefined,
    });

    const projectData = await Promise.all(
      projects.nodes.map(async project => {
        const lead = await project.lead;
        return {
          id: project.id,
          name: project.name,
          state: project.state,
          progress: project.progress,
          targetDate: project.targetDate,
          lead: lead ? { id: lead.id, name: lead.name } : null,
          url: project.url,
        };
      })
    );

    return NextResponse.json({ projects: projectData });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch projects' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { name, description, teamIds, targetDate, leadId } = await request.json();

    const payload = await linear.createProject({
      name,
      description,
      teamIds,
      targetDate,
      leadId,
    });

    if (!payload.success) {
      return NextResponse.json(
        { error: 'Failed to create project' },
        { status: 400 }
      );
    }

    const project = await payload.project;
    return NextResponse.json({
      id: project?.id,
      name: project?.name,
      url: project?.url,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}
```

## Server Action Example

```typescript
// actions/projects.ts
'use server';

import { linear } from '@/lib/linear';
import { revalidatePath } from 'next/cache';

export async function createProject(formData: FormData) {
  const name = formData.get('name') as string;
  const description = formData.get('description') as string;
  const teamId = formData.get('teamId') as string;
  const targetDate = formData.get('targetDate') as string;

  const payload = await linear.createProject({
    name,
    description,
    teamIds: [teamId],
    targetDate: targetDate || undefined,
  });

  if (!payload.success) {
    throw new Error('Failed to create project');
  }

  const project = await payload.project;
  revalidatePath('/projects');

  return {
    id: project?.id,
    url: project?.url,
  };
}

export async function updateProjectState(
  projectId: string,
  state: 'planned' | 'started' | 'paused' | 'completed' | 'canceled'
) {
  const payload = await linear.updateProject(projectId, { state });

  if (!payload.success) {
    throw new Error('Failed to update project');
  }

  revalidatePath('/projects');
}

export async function postProjectUpdate(
  projectId: string,
  body: string,
  health: 'onTrack' | 'atRisk' | 'offTrack'
) {
  const payload = await linear.createProjectUpdate({
    projectId,
    body,
    health,
  });

  if (!payload.success) {
    throw new Error('Failed to post update');
  }

  revalidatePath(`/projects/${projectId}`);
}
```

## Tips

1. **Track progress**: Use `project.progress` for the calculated completion percentage
2. **Use milestones**: Break projects into milestones for better tracking
3. **Regular updates**: Use project updates to communicate status to stakeholders
4. **Health status**: Set health to 'atRisk' or 'offTrack' early to flag issues
5. **Multi-team projects**: Projects can span multiple teams for cross-functional work
6. **Scope tracking**: `project.scope` shows total issue count for capacity planning
