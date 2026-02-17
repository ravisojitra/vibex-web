# Dodo Payments Subscription Reference

Complete guide to managing subscriptions with Dodo Payments.

## Subscription Lifecycle

```
┌─────────────────┐
│   Created       │  Customer initiates checkout
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Active       │  Payment successful, access granted
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐  ┌──────────┐
│On Hold │  │ Renews   │  Payment failed or successful renewal
└────┬───┘  └────┬─────┘
     │           │
     │           │
     ▼           │
┌─────────────────┐
│   Cancelled     │  User or payment failure cancellation
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Ended        │  Access revoked after period end
└─────────────────┘
```

---

## Creating Subscription Products

First, create a subscription product in your Dodo Payments dashboard or via API:

```typescript
import { dodo } from '@/lib/dodo';

// Create a monthly subscription product
const monthlyPlan = await dodo.products.create({
  name: 'Pro Plan - Monthly',
  description: 'Full access to all features',
  price: {
    amount: 2999,  // $29.99
    currency: 'USD',
    type: 'recurring',
    recurring_interval: 'month',
  },
});

// Create a yearly subscription product (with discount)
const yearlyPlan = await dodo.products.create({
  name: 'Pro Plan - Yearly',
  description: 'Full access to all features (2 months free)',
  price: {
    amount: 29900,  // $299.00 (normally $359.88)
    currency: 'USD',
    type: 'recurring',
    recurring_interval: 'year',
  },
});
```

---

## Creating a Subscription Checkout

```typescript
// app/api/subscribe/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { productId, plan } = await request.json();

    // Get or create Dodo customer
    let customerId = session.user.dodoCustomerId;

    if (!customerId) {
      const customer = await dodo.customers.create({
        email: session.user.email,
        name: session.user.name,
        metadata: { userId: session.user.id },
      });
      customerId = customer.customer_id;

      // Save to your database
      await db.users.update({
        where: { id: session.user.id },
        data: { dodoCustomerId: customerId },
      });
    }

    // Create checkout session
    const checkoutSession = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer_id: customerId,
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?subscribed=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing`,
      payment_link: true,
      metadata: {
        userId: session.user.id,
        plan,
      },
    });

    return NextResponse.json({ checkout_url: checkoutSession.url });
  } catch (error) {
    console.error('Subscription error:', error);
    return NextResponse.json(
      { error: 'Failed to create subscription' },
      { status: 500 }
    );
  }
}
```

---

## Retrieving Subscriptions

### Get User's Active Subscription

```typescript
// lib/subscription.ts
import { dodo } from '@/lib/dodo';

export async function getUserSubscription(customerId: string) {
  const subscriptions = [];

  for await (const sub of dodo.subscriptions.list({ customer_id: customerId })) {
    subscriptions.push(sub);
  }

  // Return active subscription
  return subscriptions.find(s => s.status === 'active') || null;
}

export async function getSubscriptionDetails(subscriptionId: string) {
  return await dodo.subscriptions.retrieve(subscriptionId);
}
```

### Check Subscription Status

```typescript
// app/api/subscription/status/route.ts
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { getUserSubscription } from '@/lib/subscription';

export async function GET() {
  const session = await getServerSession();
  if (!session?.user?.dodoCustomerId) {
    return NextResponse.json({
      hasSubscription: false,
      status: null,
    });
  }

  const subscription = await getUserSubscription(session.user.dodoCustomerId);

  if (!subscription) {
    return NextResponse.json({
      hasSubscription: false,
      status: null,
    });
  }

  return NextResponse.json({
    hasSubscription: true,
    status: subscription.status,
    currentPeriodEnd: subscription.current_period_end,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    productId: subscription.product_id,
    recurringInterval: subscription.recurring_interval,
  });
}
```

---

## Managing Subscriptions

### Cancel Subscription

```typescript
// app/api/subscription/cancel/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { subscriptionId, immediate = false } = await request.json();

  try {
    if (immediate) {
      // Cancel immediately
      await dodo.subscriptions.update(subscriptionId, {
        status: 'cancelled',
      });
    } else {
      // Cancel at period end (recommended)
      await dodo.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Cancel subscription error:', error);
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 500 }
    );
  }
}
```

### Reactivate Cancelled Subscription

```typescript
// app/api/subscription/reactivate/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { subscriptionId } = await request.json();

  try {
    // Reactivate if cancelled but not yet ended
    await dodo.subscriptions.update(subscriptionId, {
      cancel_at_period_end: false,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to reactivate subscription' },
      { status: 500 }
    );
  }
}
```

### Change Subscription Plan

```typescript
// app/api/subscription/change-plan/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { subscriptionId, newProductId } = await request.json();

  try {
    // Update subscription to new product
    await dodo.subscriptions.update(subscriptionId, {
      product_id: newProductId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to change plan' },
      { status: 500 }
    );
  }
}
```

---

## Customer Portal

Let users manage their own subscriptions via the Dodo customer portal:

```typescript
// app/api/customer-portal/route.ts
import { DodoCustomerPortalHandler } from '@dodopayments/nextjs';

export const { GET, POST } = DodoCustomerPortalHandler({
  apiKey: process.env.DODO_PAYMENTS_API_KEY!,
  environment: process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode',
  returnUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`,
});
```

Usage in your app:

```typescript
// components/manage-subscription-button.tsx
'use client';

export function ManageSubscriptionButton({ customerId }: { customerId: string }) {
  const handleClick = async () => {
    const response = await fetch(`/api/customer-portal?customer_id=${customerId}`);
    const { url } = await response.json();
    window.location.href = url;
  };

  return (
    <button onClick={handleClick}>
      Manage Subscription
    </button>
  );
}
```

---

## Subscription Response Structure

```typescript
interface Subscription {
  subscription_id: string;
  customer_id: string;
  product_id: string;
  checkout_id?: string;
  discount_id?: string;

  // Status
  status: 'active' | 'on_hold' | 'paused' | 'cancelled';

  // Billing cycle
  recurring_interval: 'day' | 'week' | 'month' | 'year';
  current_period_start: string;  // ISO date
  current_period_end: string;    // ISO date

  // Cancellation
  cancel_at_period_end: boolean;
  cancelled_at?: string;
  ends_at?: string;
  ended_at?: string;

  // Start date
  started_at: string;

  // Customer cancellation info
  customer_cancellation_reason?: string;
  customer_cancellation_comment?: string;

  // Custom data
  metadata?: Record<string, string>;
  custom_field_data?: Record<string, any>;
  user_id?: string;
}
```

---

## Access Control Pattern

```typescript
// middleware.ts or lib/auth.ts
import { getServerSession } from 'next-auth';
import { getUserSubscription } from '@/lib/subscription';

export async function checkSubscriptionAccess(): Promise<{
  hasAccess: boolean;
  subscription: Subscription | null;
  reason?: string;
}> {
  const session = await getServerSession();

  if (!session?.user) {
    return { hasAccess: false, subscription: null, reason: 'not_authenticated' };
  }

  if (!session.user.dodoCustomerId) {
    return { hasAccess: false, subscription: null, reason: 'no_subscription' };
  }

  const subscription = await getUserSubscription(session.user.dodoCustomerId);

  if (!subscription) {
    return { hasAccess: false, subscription: null, reason: 'no_subscription' };
  }

  if (subscription.status !== 'active') {
    return { hasAccess: false, subscription, reason: `subscription_${subscription.status}` };
  }

  // Check if period has ended
  if (new Date(subscription.current_period_end) < new Date()) {
    return { hasAccess: false, subscription, reason: 'subscription_expired' };
  }

  return { hasAccess: true, subscription };
}
```

Usage in API routes:

```typescript
// app/api/pro-feature/route.ts
import { checkSubscriptionAccess } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  const { hasAccess, reason } = await checkSubscriptionAccess();

  if (!hasAccess) {
    return NextResponse.json(
      { error: 'Subscription required', reason },
      { status: 403 }
    );
  }

  // Proceed with pro feature...
  return NextResponse.json({ data: 'Pro content here' });
}
```

---

## React Hook for Subscription Status

```typescript
// hooks/use-subscription.ts
'use client';

import useSWR from 'swr';

interface SubscriptionStatus {
  hasSubscription: boolean;
  status: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  productId: string | null;
  isLoading: boolean;
  error: Error | null;
}

export function useSubscription(): SubscriptionStatus {
  const { data, error, isLoading } = useSWR('/api/subscription/status', (url) =>
    fetch(url).then((res) => res.json())
  );

  return {
    hasSubscription: data?.hasSubscription ?? false,
    status: data?.status ?? null,
    currentPeriodEnd: data?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: data?.cancelAtPeriodEnd ?? false,
    productId: data?.productId ?? null,
    isLoading,
    error,
  };
}
```

Usage:

```typescript
// components/pricing-card.tsx
'use client';

import { useSubscription } from '@/hooks/use-subscription';

export function PricingCard({ productId, name, price }: Props) {
  const { hasSubscription, productId: currentProductId } = useSubscription();

  const isCurrentPlan = currentProductId === productId;

  return (
    <div className="pricing-card">
      <h3>{name}</h3>
      <p>${price}/mo</p>
      {isCurrentPlan ? (
        <button disabled>Current Plan</button>
      ) : hasSubscription ? (
        <button onClick={() => changePlan(productId)}>Switch Plan</button>
      ) : (
        <button onClick={() => subscribe(productId)}>Subscribe</button>
      )}
    </div>
  );
}
```

---

## Important Notes

- **Subscription products must be created first** in dashboard or via API
- **Handle webhook events** to sync subscription status with your database
- **Use `cancel_at_period_end: true`** for graceful cancellation (user keeps access until period ends)
- **Store customer IDs** to link Dodo subscriptions with your users
- **Check `current_period_end`** to verify access hasn't expired
- **Handle `on_hold` status** - payment failed but user may still want to retry
