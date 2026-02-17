# Stripe Webhook Event Handling

## Complete Webhook Handler

```typescript
// app/api/webhooks/stripe/route.ts
import { stripe } from '@/lib/stripe';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  const body = await request.text();
  const signature = headers().get('stripe-signature')!;

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (error: any) {
    console.error(`Webhook signature verification failed: ${error.message}`);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      // Checkout Events
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object);
        break;

      case 'checkout.session.expired':
        await handleCheckoutExpired(event.data.object);
        break;

      // Subscription Events
      case 'customer.subscription.created':
        await handleSubscriptionCreated(event.data.object);
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;

      // Invoice Events
      case 'invoice.paid':
        await handleInvoicePaid(event.data.object);
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object);
        break;

      // Payment Intent Events
      case 'payment_intent.succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Error handling webhook:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}

// Handler Functions

async function handleCheckoutCompleted(session: any) {
  const customerId = session.customer;
  const subscriptionId = session.subscription;
  const metadata = session.metadata;

  if (session.mode === 'subscription') {
    // Update user subscription status
    await db.user.update({
      where: { stripeCustomerId: customerId },
      data: {
        subscriptionId,
        subscriptionStatus: 'active',
      },
    });
  } else if (session.mode === 'payment') {
    // Handle one-time payment
    await db.order.update({
      where: { id: metadata.orderId },
      data: { status: 'paid' },
    });
  }
}

async function handleSubscriptionCreated(subscription: any) {
  await db.user.update({
    where: { stripeCustomerId: subscription.customer },
    data: {
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
    },
  });
}

async function handleSubscriptionUpdated(subscription: any) {
  await db.user.update({
    where: { stripeCustomerId: subscription.customer },
    data: {
      subscriptionStatus: subscription.status,
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
  });
}

async function handleSubscriptionDeleted(subscription: any) {
  await db.user.update({
    where: { stripeCustomerId: subscription.customer },
    data: {
      subscriptionId: null,
      subscriptionStatus: 'cancelled',
    },
  });
}

async function handleInvoicePaid(invoice: any) {
  // Extend subscription access
  await db.user.update({
    where: { stripeCustomerId: invoice.customer },
    data: {
      subscriptionStatus: 'active',
    },
  });
}

async function handleInvoicePaymentFailed(invoice: any) {
  // Notify user of payment failure
  await db.user.update({
    where: { stripeCustomerId: invoice.customer },
    data: {
      subscriptionStatus: 'past_due',
    },
  });

  // Send email notification
  // await sendPaymentFailedEmail(user.email);
}

async function handlePaymentSucceeded(paymentIntent: any) {
  console.log('Payment succeeded:', paymentIntent.id);
}

async function handlePaymentFailed(paymentIntent: any) {
  console.log('Payment failed:', paymentIntent.id);
}
```

## Local Webhook Testing

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login to Stripe
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# The CLI will output a webhook signing secret (whsec_...)
# Use this for STRIPE_WEBHOOK_SECRET in development
```

## Webhook Signature Verification in Next.js Config

```typescript
// next.config.js
module.exports = {
  experimental: {
    serverActions: true,
  },
};
```

```typescript
// app/api/webhooks/stripe/route.ts
// Disable body parsing for webhook routes
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
```

## Common Webhook Events Reference

| Event | Description |
|-------|-------------|
| `checkout.session.completed` | Payment successful via Checkout |
| `customer.subscription.created` | New subscription started |
| `customer.subscription.updated` | Subscription plan changed |
| `customer.subscription.deleted` | Subscription cancelled |
| `invoice.paid` | Invoice payment succeeded |
| `invoice.payment_failed` | Invoice payment failed |
| `payment_intent.succeeded` | Direct payment succeeded |
| `payment_intent.payment_failed` | Direct payment failed |
| `customer.created` | New customer created |
