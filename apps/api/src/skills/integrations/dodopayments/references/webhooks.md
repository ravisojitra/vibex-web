# Dodo Payments Webhook Reference

Complete guide to handling Dodo Payments webhook events.

## Webhook Setup

### Environment Variables

```env
DODO_PAYMENTS_WEBHOOK_KEY=whk_your_webhook_secret
```

### Using Next.js Adaptor (Recommended)

```typescript
// app/api/webhooks/dodo/route.ts
import { DodoWebhookHandler } from '@dodopayments/nextjs';

export const POST = DodoWebhookHandler({
  webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY!,

  // Payment events
  onPaymentSucceeded: async (payload) => { /* ... */ },
  onPaymentFailed: async (payload) => { /* ... */ },
  onPaymentProcessing: async (payload) => { /* ... */ },
  onPaymentCancelled: async (payload) => { /* ... */ },

  // Subscription events
  onSubscriptionActive: async (payload) => { /* ... */ },
  onSubscriptionOnHold: async (payload) => { /* ... */ },

  // Refund events
  onRefundSucceeded: async (payload) => { /* ... */ },
  onRefundFailed: async (payload) => { /* ... */ },

  // Dispute events
  onDisputeOpened: async (payload) => { /* ... */ },
  onDisputeExpired: async (payload) => { /* ... */ },
  onDisputeAccepted: async (payload) => { /* ... */ },
  onDisputeCancelled: async (payload) => { /* ... */ },
  onDisputeChallenged: async (payload) => { /* ... */ },
  onDisputeWon: async (payload) => { /* ... */ },
  onDisputeLost: async (payload) => { /* ... */ },

  // Catch-all handler
  onPayload: async (payload) => {
    console.log('Received event:', payload.type);
  },
});
```

### Manual Webhook Handler

```typescript
// app/api/webhooks/dodo/route.ts
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import crypto from 'crypto';

export async function POST(request: Request) {
  const body = await request.text();
  const headersList = headers();
  const signature = headersList.get('webhook-signature');

  // Verify webhook signature
  if (!verifyWebhookSignature(body, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const payload = JSON.parse(body);

  switch (payload.type) {
    case 'payment.succeeded':
      await handlePaymentSucceeded(payload);
      break;
    case 'payment.failed':
      await handlePaymentFailed(payload);
      break;
    case 'subscription.active':
      await handleSubscriptionActive(payload);
      break;
    case 'subscription.on_hold':
      await handleSubscriptionOnHold(payload);
      break;
    case 'refund.succeeded':
      await handleRefundSucceeded(payload);
      break;
    default:
      console.log('Unhandled event type:', payload.type);
  }

  return NextResponse.json({ received: true });
}

function verifyWebhookSignature(body: string, signature: string | null): boolean {
  if (!signature) return false;

  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY!;
  const expectedSignature = crypto
    .createHmac('sha256', webhookKey)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}
```

---

## Webhook Event Types

### Payment Events

#### `payment.succeeded`

Triggered when a payment is successfully completed.

```typescript
interface PaymentSucceededPayload {
  type: 'payment.succeeded';
  business_id: string;
  data: {
    payment_id: string;
    customer: {
      customer_id: string;
      email: string;
      name: string;
    };
    total_amount: number;      // Amount in cents
    currency: string;          // e.g., 'USD'
    status: 'succeeded';
    product_cart: Array<{
      product_id: string;
      quantity: number;
    }>;
    subscription_id?: string;  // Present for subscription payments
    metadata?: Record<string, string>;
    created_at: string;
  };
}

async function handlePaymentSucceeded(payload: PaymentSucceededPayload) {
  const { payment_id, customer, total_amount, subscription_id } = payload.data;

  // Update database
  await db.payments.create({
    paymentId: payment_id,
    customerId: customer.customer_id,
    email: customer.email,
    amount: total_amount,
    subscriptionId: subscription_id,
    status: 'succeeded',
  });

  // Send confirmation email
  await sendPaymentConfirmation(customer.email, total_amount);
}
```

#### `payment.failed`

Triggered when a payment fails.

```typescript
interface PaymentFailedPayload {
  type: 'payment.failed';
  business_id: string;
  data: {
    payment_id: string;
    customer: {
      customer_id: string;
      email: string;
    };
    total_amount: number;
    currency: string;
    status: 'failed';
    failure_reason?: string;
    subscription_id?: string;
  };
}

async function handlePaymentFailed(payload: PaymentFailedPayload) {
  const { customer, failure_reason, subscription_id } = payload.data;

  // Notify user
  await sendPaymentFailedEmail(customer.email, failure_reason);

  // If subscription payment failed, may need to update access
  if (subscription_id) {
    await updateSubscriptionStatus(subscription_id, 'payment_failed');
  }
}
```

#### `payment.processing`

Triggered when payment is being processed.

```typescript
interface PaymentProcessingPayload {
  type: 'payment.processing';
  business_id: string;
  data: {
    payment_id: string;
    customer: {
      customer_id: string;
      email: string;
    };
    total_amount: number;
    currency: string;
    status: 'processing';
  };
}
```

#### `payment.cancelled`

Triggered when a payment is cancelled.

```typescript
interface PaymentCancelledPayload {
  type: 'payment.cancelled';
  business_id: string;
  data: {
    payment_id: string;
    customer: {
      customer_id: string;
      email: string;
    };
    status: 'cancelled';
    cancelled_at: string;
    cancellation_reason?: string;
  };
}
```

---

### Subscription Events

#### `subscription.active`

Triggered when a subscription becomes active (new or renewed).

```typescript
interface SubscriptionActivePayload {
  type: 'subscription.active';
  business_id: string;
  data: {
    subscription_id: string;
    customer_id: string;
    product_id: string;
    status: 'active';
    recurring_interval: 'day' | 'week' | 'month' | 'year';
    current_period_start: string;
    current_period_end: string;
    started_at: string;
    metadata?: Record<string, string>;
  };
}

async function handleSubscriptionActive(payload: SubscriptionActivePayload) {
  const { subscription_id, customer_id, product_id, current_period_end } = payload.data;

  // Grant or extend access
  await db.users.update({
    where: { dodoCustomerId: customer_id },
    data: {
      subscriptionId: subscription_id,
      subscriptionStatus: 'active',
      productId: product_id,
      accessExpiresAt: new Date(current_period_end),
    },
  });
}
```

#### `subscription.on_hold`

Triggered when a subscription is put on hold (usually due to failed payment).

```typescript
interface SubscriptionOnHoldPayload {
  type: 'subscription.on_hold';
  business_id: string;
  data: {
    subscription_id: string;
    customer_id: string;
    product_id: string;
    status: 'on_hold';
    on_hold_reason?: string;
    current_period_end: string;
  };
}

async function handleSubscriptionOnHold(payload: SubscriptionOnHoldPayload) {
  const { subscription_id, customer_id } = payload.data;

  // Update user access
  await db.users.update({
    where: { dodoCustomerId: customer_id },
    data: {
      subscriptionStatus: 'on_hold',
    },
  });

  // Notify user
  const user = await db.users.findUnique({ where: { dodoCustomerId: customer_id } });
  await sendSubscriptionOnHoldEmail(user.email);
}
```

#### `subscription.renewed`

Triggered when a subscription is successfully renewed.

```typescript
interface SubscriptionRenewedPayload {
  type: 'subscription.renewed';
  business_id: string;
  data: {
    subscription_id: string;
    customer_id: string;
    current_period_start: string;
    current_period_end: string;
    payment_id: string;
  };
}
```

#### `subscription.cancelled`

Triggered when a subscription is cancelled.

```typescript
interface SubscriptionCancelledPayload {
  type: 'subscription.cancelled';
  business_id: string;
  data: {
    subscription_id: string;
    customer_id: string;
    status: 'cancelled';
    cancelled_at: string;
    ends_at: string;  // Access valid until this date
    cancel_at_period_end: boolean;
    cancellation_reason?: string;
    cancellation_comment?: string;
  };
}

async function handleSubscriptionCancelled(payload: SubscriptionCancelledPayload) {
  const { subscription_id, customer_id, ends_at } = payload.data;

  await db.users.update({
    where: { dodoCustomerId: customer_id },
    data: {
      subscriptionStatus: 'cancelled',
      accessExpiresAt: new Date(ends_at),
    },
  });
}
```

---

### Refund Events

#### `refund.succeeded`

```typescript
interface RefundSucceededPayload {
  type: 'refund.succeeded';
  business_id: string;
  data: {
    refund_id: string;
    payment_id: string;
    amount: number;
    currency: string;
    status: 'succeeded';
    reason?: string;
    created_at: string;
  };
}

async function handleRefundSucceeded(payload: RefundSucceededPayload) {
  const { refund_id, payment_id, amount } = payload.data;

  // Update records
  await db.refunds.create({
    refundId: refund_id,
    paymentId: payment_id,
    amount,
    status: 'succeeded',
  });

  // May need to revoke access
  const payment = await db.payments.findUnique({ where: { paymentId: payment_id } });
  if (payment.subscriptionId) {
    await revokeSubscriptionAccess(payment.subscriptionId);
  }
}
```

#### `refund.failed`

```typescript
interface RefundFailedPayload {
  type: 'refund.failed';
  business_id: string;
  data: {
    refund_id: string;
    payment_id: string;
    amount: number;
    status: 'failed';
    failure_reason?: string;
  };
}
```

---

### Dispute Events

#### `dispute.opened`

```typescript
interface DisputeOpenedPayload {
  type: 'dispute.opened';
  business_id: string;
  data: {
    dispute_id: string;
    payment_id: string;
    amount: number;
    currency: string;
    reason: string;
    evidence_due_by: string;
    status: 'opened';
  };
}

async function handleDisputeOpened(payload: DisputeOpenedPayload) {
  const { dispute_id, payment_id, reason, evidence_due_by } = payload.data;

  // Alert team immediately
  await sendDisputeAlert({
    disputeId: dispute_id,
    paymentId: payment_id,
    reason,
    evidenceDueBy: evidence_due_by,
  });
}
```

Other dispute events follow the same pattern:
- `dispute.expired` - Evidence deadline passed
- `dispute.accepted` - You accepted the dispute
- `dispute.cancelled` - Customer cancelled the dispute
- `dispute.challenged` - You submitted evidence
- `dispute.won` - Dispute resolved in your favor
- `dispute.lost` - Dispute resolved in customer's favor

---

## Complete Example

```typescript
// app/api/webhooks/dodo/route.ts
import { DodoWebhookHandler } from '@dodopayments/nextjs';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';

export const POST = DodoWebhookHandler({
  webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY!,

  onPaymentSucceeded: async (payload) => {
    const { payment_id, customer, total_amount, subscription_id } = payload.data;

    await db.payments.create({
      data: {
        paymentId: payment_id,
        customerId: customer.customer_id,
        email: customer.email,
        amount: total_amount,
        subscriptionId: subscription_id,
        status: 'succeeded',
      },
    });

    await sendEmail({
      to: customer.email,
      subject: 'Payment Confirmed',
      template: 'payment-success',
      data: { amount: total_amount / 100 },
    });
  },

  onSubscriptionActive: async (payload) => {
    const { subscription_id, customer_id, product_id, current_period_end } = payload.data;

    await db.users.update({
      where: { dodoCustomerId: customer_id },
      data: {
        subscriptionId: subscription_id,
        subscriptionStatus: 'active',
        productId: product_id,
        accessExpiresAt: new Date(current_period_end),
        isPro: true,
      },
    });
  },

  onSubscriptionOnHold: async (payload) => {
    const { customer_id } = payload.data;

    await db.users.update({
      where: { dodoCustomerId: customer_id },
      data: {
        subscriptionStatus: 'on_hold',
        isPro: false,
      },
    });
  },

  onRefundSucceeded: async (payload) => {
    const { payment_id } = payload.data;

    const payment = await db.payments.findUnique({
      where: { paymentId: payment_id },
    });

    if (payment?.subscriptionId) {
      await db.users.update({
        where: { subscriptionId: payment.subscriptionId },
        data: {
          subscriptionStatus: 'refunded',
          isPro: false,
        },
      });
    }
  },

  onDisputeOpened: async (payload) => {
    const { dispute_id, payment_id, reason } = payload.data;

    // Alert team via Slack/email
    await fetch(process.env.SLACK_WEBHOOK_URL!, {
      method: 'POST',
      body: JSON.stringify({
        text: `Dispute opened! ID: ${dispute_id}, Payment: ${payment_id}, Reason: ${reason}`,
      }),
    });
  },
});
```

---

## Testing Webhooks Locally

Use a tool like ngrok or localtunnel to expose your local server:

```bash
# Install ngrok
npm install -g ngrok

# Start your Next.js dev server
npm run dev

# In another terminal, expose port 3000
ngrok http 3000
```

Then configure your webhook endpoint in the Dodo Payments dashboard:
`https://your-ngrok-url.ngrok.io/api/webhooks/dodo`

## Important Notes

- **Always verify signatures** to prevent spoofed webhooks
- **Return 200 quickly** - process heavy tasks asynchronously
- **Handle duplicates** - webhooks may be sent multiple times
- **Log all events** for debugging and audit trails
- **Test in test_mode** before going live
