# Linear Webhooks Reference

Complete guide to receiving and handling Linear webhook events.

## Webhook Overview

Linear webhooks notify your application when events occur (issues created, updated, comments added, etc.). Webhooks are configured in Linear's settings or via the API.

## Webhook Payload Structure

```typescript
interface LinearWebhookPayload {
  action: 'create' | 'update' | 'remove';
  actor?: {
    id: string;
    name: string;
    type: 'user' | 'application';
  };
  createdAt: string;           // ISO timestamp
  data: WebhookData;           // Entity data (varies by type)
  type: WebhookType;
  url: string;                 // API URL to fetch full entity
  updatedFrom?: {              // Previous values (for updates)
    [key: string]: any;
  };
  organizationId: string;
  webhookTimestamp: number;
  webhookId: string;
}

type WebhookType =
  | 'Issue'
  | 'IssueLabel'
  | 'Comment'
  | 'Project'
  | 'ProjectUpdate'
  | 'Cycle'
  | 'Reaction'
  | 'IssueRelation'
  | 'IssueSLA'
  | 'Attachment';
```

## Event Types and Payloads

### Issue Events

```typescript
// Issue created/updated/removed
interface IssueWebhookData {
  id: string;
  identifier: string;          // e.g., "ENG-123"
  title: string;
  description?: string;
  priority: number;
  priorityLabel: string;
  estimate?: number;
  dueDate?: string;
  url: string;
  createdAt: string;
  updatedAt: string;

  // IDs for relations
  teamId: string;
  creatorId?: string;
  assigneeId?: string;
  stateId: string;
  projectId?: string;
  cycleId?: string;
  parentId?: string;
  labelIds: string[];

  // Embedded objects (partial)
  team: { id: string; key: string; name: string };
  state: { id: string; name: string; type: string; color: string };
  assignee?: { id: string; name: string; email: string };
  labels: Array<{ id: string; name: string; color: string }>;
}
```

### Comment Events

```typescript
interface CommentWebhookData {
  id: string;
  body: string;
  issueId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  editedAt?: string;

  // Embedded
  issue: { id: string; identifier: string; title: string };
  user: { id: string; name: string; email: string };
}
```

### Project Events

```typescript
interface ProjectWebhookData {
  id: string;
  name: string;
  description?: string;
  state: string;
  progress: number;
  targetDate?: string;
  startDate?: string;
  url: string;
  createdAt: string;
  updatedAt: string;

  leadId?: string;
  teamIds: string[];
}
```

### Cycle Events

```typescript
interface CycleWebhookData {
  id: string;
  name?: string;
  number: number;
  startsAt: string;
  endsAt: string;
  completedAt?: string;
  progress: number;
  scope: number;
  teamId: string;
  createdAt: string;
  updatedAt: string;
}
```

## Setting Up Webhooks

### Via Linear UI

1. Go to Settings > API > Webhooks
2. Click "New webhook"
3. Enter your endpoint URL
4. Select the event types to subscribe to
5. Optionally add a label/team filter
6. Save the webhook

### Via API

```typescript
const payload = await linear.createWebhook({
  url: 'https://your-app.com/api/linear/webhook',
  resourceTypes: ['Issue', 'Comment', 'Project'],
  teamId: 'team-id',         // Optional: filter by team
  label: 'Production',        // Optional: name for the webhook
  enabled: true,
});

if (payload.success) {
  const webhook = await payload.webhook;
  console.log('Webhook created:', webhook?.id);
  // Store webhook.secret for signature verification
}
```

## Webhook Handler (Next.js App Router)

```typescript
// app/api/linear/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const WEBHOOK_SECRET = process.env.LINEAR_WEBHOOK_SECRET!;

// Verify webhook signature
function verifySignature(body: string, signature: string): boolean {
  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET);
  const digest = hmac.update(body).digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(digest)
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get('linear-signature');

    // Verify signature if secret is configured
    if (WEBHOOK_SECRET && signature) {
      if (!verifySignature(body, signature)) {
        console.error('Invalid webhook signature');
        return NextResponse.json(
          { error: 'Invalid signature' },
          { status: 401 }
        );
      }
    }

    const payload = JSON.parse(body);
    const { action, type, data, updatedFrom, actor } = payload;

    console.log(`[Linear Webhook] ${action} ${type}:`, data.id);

    // Route to handlers based on type
    switch (type) {
      case 'Issue':
        await handleIssueEvent(action, data, updatedFrom, actor);
        break;
      case 'Comment':
        await handleCommentEvent(action, data, actor);
        break;
      case 'Project':
        await handleProjectEvent(action, data, updatedFrom, actor);
        break;
      case 'Cycle':
        await handleCycleEvent(action, data, updatedFrom, actor);
        break;
      default:
        console.log(`Unhandled webhook type: ${type}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

// Handler functions
async function handleIssueEvent(
  action: string,
  data: IssueWebhookData,
  updatedFrom: Record<string, any> | undefined,
  actor: { id: string; name: string } | undefined
) {
  switch (action) {
    case 'create':
      console.log(`Issue created: ${data.identifier} - ${data.title}`);
      // Notify team, update external systems, etc.
      break;

    case 'update':
      // Check what changed
      if (updatedFrom?.stateId && data.stateId !== updatedFrom.stateId) {
        console.log(`Issue ${data.identifier} state changed to: ${data.state.name}`);
        // Handle state transition
      }

      if (updatedFrom?.assigneeId !== data.assigneeId) {
        console.log(`Issue ${data.identifier} assigned to: ${data.assignee?.name || 'unassigned'}`);
        // Notify new assignee
      }

      if (updatedFrom?.priority !== data.priority) {
        console.log(`Issue ${data.identifier} priority changed to: ${data.priorityLabel}`);
      }
      break;

    case 'remove':
      console.log(`Issue removed: ${data.identifier}`);
      break;
  }
}

async function handleCommentEvent(
  action: string,
  data: CommentWebhookData,
  actor: { id: string; name: string } | undefined
) {
  if (action === 'create') {
    console.log(`New comment on ${data.issue.identifier} by ${data.user.name}`);
    // Send notification, sync to Slack, etc.
  }
}

async function handleProjectEvent(
  action: string,
  data: ProjectWebhookData,
  updatedFrom: Record<string, any> | undefined,
  actor: { id: string; name: string } | undefined
) {
  if (action === 'update' && updatedFrom?.state !== data.state) {
    console.log(`Project "${data.name}" state changed to: ${data.state}`);
    // Notify stakeholders of project status change
  }
}

async function handleCycleEvent(
  action: string,
  data: CycleWebhookData,
  updatedFrom: Record<string, any> | undefined,
  actor: { id: string; name: string } | undefined
) {
  if (action === 'update' && data.completedAt && !updatedFrom?.completedAt) {
    console.log(`Cycle ${data.number} completed!`);
    // Generate sprint summary, notify team
  }
}
```

## Detecting Specific Changes

### Issue State Transitions

```typescript
async function handleIssueUpdate(
  data: IssueWebhookData,
  updatedFrom?: Record<string, any>
) {
  if (!updatedFrom?.stateId) return;

  const previousStateType = updatedFrom.state?.type;
  const currentStateType = data.state.type;

  // Issue moved to "started" (in progress)
  if (previousStateType !== 'started' && currentStateType === 'started') {
    console.log(`${data.identifier} started by ${data.assignee?.name}`);
    // Start timer, update sprint burndown
  }

  // Issue completed
  if (previousStateType !== 'completed' && currentStateType === 'completed') {
    console.log(`${data.identifier} completed!`);
    // Update metrics, notify stakeholders
  }

  // Issue reopened
  if (previousStateType === 'completed' && currentStateType !== 'completed') {
    console.log(`${data.identifier} reopened`);
    // Alert, update metrics
  }
}
```

### Priority Changes

```typescript
async function handlePriorityChange(
  data: IssueWebhookData,
  updatedFrom?: Record<string, any>
) {
  if (updatedFrom?.priority === undefined) return;

  const previousPriority = updatedFrom.priority;
  const currentPriority = data.priority;

  // Escalated to urgent
  if (currentPriority === 1 && previousPriority > 1) {
    console.log(`URGENT: ${data.identifier} escalated to Urgent priority`);
    // Send alert, page on-call
  }

  // De-escalated from urgent
  if (previousPriority === 1 && currentPriority > 1) {
    console.log(`${data.identifier} de-escalated from Urgent`);
  }
}
```

### Assignment Changes

```typescript
async function handleAssignmentChange(
  data: IssueWebhookData,
  updatedFrom?: Record<string, any>
) {
  const previousAssignee = updatedFrom?.assigneeId;
  const currentAssignee = data.assigneeId;

  if (previousAssignee === currentAssignee) return;

  if (!previousAssignee && currentAssignee) {
    // Newly assigned
    console.log(`${data.identifier} assigned to ${data.assignee?.name}`);
    // Notify assignee
  } else if (previousAssignee && !currentAssignee) {
    // Unassigned
    console.log(`${data.identifier} unassigned`);
  } else {
    // Reassigned
    console.log(`${data.identifier} reassigned to ${data.assignee?.name}`);
    // Notify new assignee
  }
}
```

## Webhook Handler (Next.js Pages Router)

```typescript
// pages/api/linear/webhook.ts
import type { NextApiRequest, NextApiResponse } from 'next';
import crypto from 'crypto';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function getRawBody(req: NextApiRequest): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = await getRawBody(req);
    const signature = req.headers['linear-signature'] as string;

    // Verify signature
    if (process.env.LINEAR_WEBHOOK_SECRET && signature) {
      const hmac = crypto.createHmac('sha256', process.env.LINEAR_WEBHOOK_SECRET);
      const digest = hmac.update(body).digest('hex');

      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest))) {
        return res.status(401).json({ error: 'Invalid signature' });
      }
    }

    const payload = JSON.parse(body);

    // Handle webhook...
    console.log(`Received: ${payload.action} ${payload.type}`);

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
```

## Managing Webhooks via API

### List Webhooks

```typescript
const webhooks = await linear.webhooks();

for (const webhook of webhooks.nodes) {
  console.log(`${webhook.label}: ${webhook.url}`);
  console.log(`  Enabled: ${webhook.enabled}`);
  console.log(`  Resources: ${webhook.resourceTypes.join(', ')}`);
}
```

### Update Webhook

```typescript
await linear.updateWebhook('webhook-id', {
  enabled: false,  // Disable webhook
  resourceTypes: ['Issue', 'Comment'],  // Update subscribed types
});
```

### Delete Webhook

```typescript
await linear.deleteWebhook('webhook-id');
```

## Best Practices

### 1. Respond Quickly

```typescript
// Acknowledge webhook immediately, process async
export async function POST(request: NextRequest) {
  const payload = await request.json();

  // Queue for background processing
  await queue.add('linear-webhook', payload);

  // Respond immediately
  return NextResponse.json({ success: true });
}
```

### 2. Idempotency

```typescript
// Track processed webhooks to handle duplicates
async function handleWebhook(payload: LinearWebhookPayload) {
  const webhookKey = `${payload.webhookId}-${payload.webhookTimestamp}`;

  // Check if already processed
  const processed = await cache.get(webhookKey);
  if (processed) {
    console.log('Duplicate webhook, skipping');
    return;
  }

  // Process webhook
  await processWebhook(payload);

  // Mark as processed (with TTL)
  await cache.set(webhookKey, true, { ex: 86400 }); // 24 hour TTL
}
```

### 3. Retry Logic

Linear will retry failed webhooks (5xx responses) with exponential backoff. Return 200 for successfully received webhooks even if downstream processing fails.

```typescript
export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();

    try {
      await processWebhook(payload);
    } catch (processingError) {
      // Log error but still return 200
      console.error('Processing error:', processingError);
      // Queue for retry via your own system
      await errorQueue.add('failed-webhook', { payload, error: processingError });
    }

    return NextResponse.json({ success: true });
  } catch (parseError) {
    // Only return error for malformed requests
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}
```

### 4. Filtering by Team/Label

When creating webhooks, filter by team to reduce noise:

```typescript
// Create webhook for specific team only
await linear.createWebhook({
  url: 'https://your-app.com/api/webhooks/linear',
  resourceTypes: ['Issue', 'Comment'],
  teamId: 'engineering-team-id',  // Only events from this team
});
```

## Webhook Security

1. **Always verify signatures** in production
2. **Use HTTPS** for webhook endpoints
3. **Store secrets securely** in environment variables
4. **Validate payload structure** before processing
5. **Log webhook activity** for debugging

```typescript
// Example secure verification
function verifyLinearWebhook(body: string, signature: string | null): boolean {
  if (!process.env.LINEAR_WEBHOOK_SECRET) {
    console.warn('No webhook secret configured');
    return true; // Allow in development
  }

  if (!signature) {
    console.error('Missing signature header');
    return false;
  }

  const hmac = crypto.createHmac('sha256', process.env.LINEAR_WEBHOOK_SECRET);
  const expectedSignature = hmac.update(body).digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch {
    return false;
  }
}
```
