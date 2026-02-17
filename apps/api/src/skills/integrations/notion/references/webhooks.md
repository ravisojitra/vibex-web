# Notion Webhooks Reference

Guide to setting up and handling Notion webhooks for real-time updates.

## Overview

Notion webhooks allow you to receive real-time notifications when changes occur in workspaces connected to your integration.

**Note:** Webhooks are a newer Notion feature. Check the [Notion API changelog](https://developers.notion.com/changelog) for the latest webhook capabilities.

---

## Webhook Configuration

### 1. Create Webhook in Notion

Configure webhooks in your integration settings at [notion.so/my-integrations](https://www.notion.so/my-integrations):

1. Select your integration
2. Navigate to "Webhooks" section
3. Add your webhook endpoint URL
4. Select event types to receive

### 2. Webhook Endpoint Requirements

- **HTTPS required** (no HTTP)
- **Must respond with 2xx** within 30 seconds
- **Must handle verification** challenge on setup

---

## Event Types

| Event Type | Description |
|------------|-------------|
| `page.created` | New page created |
| `page.content_updated` | Page content/blocks changed |
| `page.properties_updated` | Page properties changed |
| `page.deleted` | Page moved to trash |
| `page.restored` | Page restored from trash |
| `database.created` | New database created |
| `database.content_updated` | Database content changed |
| `database.properties_updated` | Database schema changed |
| `database.deleted` | Database moved to trash |
| `database.restored` | Database restored from trash |
| `block.created` | Block added |
| `block.content_updated` | Block content changed |
| `block.deleted` | Block deleted |
| `comment.created` | Comment added |
| `comment.updated` | Comment edited |
| `comment.deleted` | Comment deleted |

---

## Webhook Payload Structure

```typescript
interface WebhookPayload {
  // Unique webhook delivery ID
  id: string;

  // Event type
  type: WebhookEventType;

  // When the event occurred
  timestamp: string; // ISO 8601

  // Integration that received the event
  integration_id: string;

  // Workspace where event occurred
  workspace_id: string;

  // Event-specific data
  data: {
    // The object that was changed
    object: 'page' | 'database' | 'block' | 'comment';

    // Object ID
    id: string;

    // Parent info
    parent?: {
      type: 'workspace' | 'page_id' | 'database_id' | 'block_id';
      workspace?: boolean;
      page_id?: string;
      database_id?: string;
      block_id?: string;
    };

    // User who made the change
    edited_by?: {
      object: 'user';
      id: string;
    };

    // Previous state (for updates)
    before?: any;

    // Current state
    after?: any;
  };

  // Attempt number (1-based)
  attempt: number;
}

type WebhookEventType =
  | 'page.created'
  | 'page.content_updated'
  | 'page.properties_updated'
  | 'page.deleted'
  | 'page.restored'
  | 'database.created'
  | 'database.content_updated'
  | 'database.properties_updated'
  | 'database.deleted'
  | 'database.restored'
  | 'block.created'
  | 'block.content_updated'
  | 'block.deleted'
  | 'comment.created'
  | 'comment.updated'
  | 'comment.deleted';
```

---

## Webhook Handler Implementation

### Next.js App Router

```typescript
// app/api/webhooks/notion/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const NOTION_WEBHOOK_SECRET = process.env.NOTION_WEBHOOK_SECRET!;

// Verify webhook signature
function verifySignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.text();
    const signature = request.headers.get('x-notion-signature');

    // Verify signature
    if (!signature || !verifySignature(payload, signature, NOTION_WEBHOOK_SECRET)) {
      console.error('Invalid webhook signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(payload);

    // Handle verification challenge
    if (event.type === 'verification') {
      return NextResponse.json({ challenge: event.challenge });
    }

    // Process the webhook event
    await processWebhookEvent(event);

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}

async function processWebhookEvent(event: WebhookPayload) {
  console.log(`Received ${event.type} event for ${event.data.object} ${event.data.id}`);

  switch (event.type) {
    case 'page.created':
      await handlePageCreated(event);
      break;
    case 'page.properties_updated':
      await handlePageUpdated(event);
      break;
    case 'page.deleted':
      await handlePageDeleted(event);
      break;
    case 'database.content_updated':
      await handleDatabaseUpdated(event);
      break;
    case 'comment.created':
      await handleNewComment(event);
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}
```

### Event Handlers

```typescript
async function handlePageCreated(event: WebhookPayload) {
  const pageId = event.data.id;
  const parentDatabaseId = event.data.parent?.database_id;

  console.log(`New page ${pageId} created in database ${parentDatabaseId}`);

  // Example: Sync to your database
  // await syncPageToLocalDb(pageId);

  // Example: Send notification
  // await sendSlackNotification(`New page created: ${pageId}`);
}

async function handlePageUpdated(event: WebhookPayload) {
  const pageId = event.data.id;
  const before = event.data.before;
  const after = event.data.after;

  // Check what changed
  if (before?.properties?.Status !== after?.properties?.Status) {
    console.log(`Status changed from ${before?.properties?.Status} to ${after?.properties?.Status}`);

    // Example: Trigger workflow on status change
    if (after?.properties?.Status?.select?.name === 'Done') {
      // await triggerCompletionWorkflow(pageId);
    }
  }
}

async function handlePageDeleted(event: WebhookPayload) {
  const pageId = event.data.id;

  console.log(`Page ${pageId} was deleted`);

  // Example: Clean up related data
  // await removeFromLocalDb(pageId);
}

async function handleDatabaseUpdated(event: WebhookPayload) {
  const databaseId = event.data.id;

  console.log(`Database ${databaseId} was updated`);

  // Example: Refresh cached schema
  // await refreshDatabaseSchema(databaseId);
}

async function handleNewComment(event: WebhookPayload) {
  const commentId = event.data.id;
  const parentPageId = event.data.parent?.page_id;

  console.log(`New comment ${commentId} on page ${parentPageId}`);

  // Example: Send notification to page assignee
  // await notifyPageAssignee(parentPageId, commentId);
}
```

---

## Verification Challenge

When you first set up a webhook, Notion sends a verification request:

```typescript
// Verification request payload
{
  "type": "verification",
  "challenge": "random-challenge-string"
}

// Your response must include the challenge
{
  "challenge": "random-challenge-string"
}
```

---

## Retry Behavior

Notion retries failed webhook deliveries:

- **Retry attempts**: Up to 5 times
- **Retry delays**: Exponential backoff (1min, 5min, 30min, 2hr, 8hr)
- **Failure conditions**: Non-2xx response, timeout (30s), connection error

### Handle Duplicate Events

```typescript
// Use event ID for idempotency
const processedEvents = new Set<string>();

async function processWebhookEvent(event: WebhookPayload) {
  // Skip if already processed
  if (processedEvents.has(event.id)) {
    console.log(`Skipping duplicate event: ${event.id}`);
    return;
  }

  processedEvents.add(event.id);

  // Or use database for persistence
  // const existing = await db.webhookEvents.findUnique({ where: { id: event.id } });
  // if (existing) return;
  // await db.webhookEvents.create({ data: { id: event.id, processedAt: new Date() } });

  // Process event...
}
```

---

## Webhook Security

### 1. Verify Signatures

Always verify the `x-notion-signature` header:

```typescript
import crypto from 'crypto';

function verifyNotionWebhook(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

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

### 2. Validate Timestamp

Prevent replay attacks by checking timestamp freshness:

```typescript
function isTimestampValid(timestamp: string, toleranceSeconds = 300): boolean {
  const eventTime = new Date(timestamp).getTime();
  const now = Date.now();
  return Math.abs(now - eventTime) <= toleranceSeconds * 1000;
}
```

### 3. Allowlist Notion IPs (Optional)

For additional security, you can verify requests come from Notion's IP ranges. Check Notion's documentation for current IP addresses.

---

## Async Processing Pattern

For long-running operations, acknowledge immediately and process async:

```typescript
import { Queue } from 'bullmq';

const webhookQueue = new Queue('notion-webhooks');

export async function POST(request: NextRequest) {
  const payload = await request.text();
  const signature = request.headers.get('x-notion-signature');

  if (!verifySignature(payload, signature!, NOTION_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const event = JSON.parse(payload);

  // Handle verification synchronously
  if (event.type === 'verification') {
    return NextResponse.json({ challenge: event.challenge });
  }

  // Queue for async processing
  await webhookQueue.add('process', event, {
    jobId: event.id, // Prevents duplicates
    removeOnComplete: true,
  });

  // Return immediately
  return NextResponse.json({ received: true });
}

// Worker processes events
const worker = new Worker('notion-webhooks', async (job) => {
  const event = job.data;
  await processWebhookEvent(event);
});
```

---

## Common Patterns

### Sync to External Database

```typescript
async function syncPageToDatabase(event: WebhookPayload) {
  const notion = new Client({ auth: process.env.NOTION_API_KEY });

  // Fetch full page data
  const page = await notion.pages.retrieve({ page_id: event.data.id });

  // Extract properties
  const data = {
    notionId: page.id,
    title: extractTitle(page),
    status: extractSelect(page, 'Status'),
    updatedAt: new Date(page.last_edited_time),
  };

  // Upsert to your database
  await db.items.upsert({
    where: { notionId: page.id },
    create: data,
    update: data,
  });
}
```

### Send Notifications

```typescript
async function notifyOnStatusChange(event: WebhookPayload) {
  const before = event.data.before?.properties?.Status?.select?.name;
  const after = event.data.after?.properties?.Status?.select?.name;

  if (before !== after && after === 'Done') {
    // Get page details
    const notion = new Client({ auth: process.env.NOTION_API_KEY });
    const page = await notion.pages.retrieve({ page_id: event.data.id });

    // Send Slack notification
    await sendSlackMessage({
      channel: '#completed',
      text: `Task completed: ${extractTitle(page)}`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Task Completed* :white_check_mark:\n<${page.url}|${extractTitle(page)}>`,
          },
        },
      ],
    });
  }
}
```

### Invalidate Cache

```typescript
async function handlePageUpdate(event: WebhookPayload) {
  const pageId = event.data.id;
  const databaseId = event.data.parent?.database_id;

  // Invalidate specific page cache
  await redis.del(`notion:page:${pageId}`);

  // Invalidate database query caches
  if (databaseId) {
    const keys = await redis.keys(`notion:db:${databaseId}:*`);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  }
}
```

---

## Testing Webhooks

### Local Development with ngrok

```bash
# Install ngrok
npm install -g ngrok

# Start your local server
npm run dev

# Expose local server
ngrok http 3000

# Use the ngrok URL in Notion webhook settings
# https://abc123.ngrok.io/api/webhooks/notion
```

### Manual Testing

```typescript
// scripts/test-webhook.ts
const testPayload = {
  id: 'test-webhook-id',
  type: 'page.created',
  timestamp: new Date().toISOString(),
  workspace_id: 'test-workspace',
  integration_id: 'test-integration',
  data: {
    object: 'page',
    id: 'test-page-id',
    parent: {
      type: 'database_id',
      database_id: 'test-database-id',
    },
  },
  attempt: 1,
};

const signature = crypto
  .createHmac('sha256', process.env.NOTION_WEBHOOK_SECRET!)
  .update(JSON.stringify(testPayload))
  .digest('hex');

const response = await fetch('http://localhost:3000/api/webhooks/notion', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-notion-signature': signature,
  },
  body: JSON.stringify(testPayload),
});

console.log('Response:', await response.json());
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Signature verification fails | Ensure you're using raw body, not parsed JSON |
| Missing events | Check webhook is subscribed to correct event types |
| Duplicate events | Implement idempotency using event ID |
| Timeouts | Process async and respond immediately |
| 401 errors | Verify webhook secret is correct |

---

## Best Practices

1. **Always verify signatures** before processing
2. **Return 200 quickly** - process async if needed
3. **Handle duplicates** with idempotency checks
4. **Log webhook events** for debugging
5. **Monitor webhook health** - track success/failure rates
6. **Use queues** for reliable async processing
7. **Implement retry logic** for your own downstream calls
