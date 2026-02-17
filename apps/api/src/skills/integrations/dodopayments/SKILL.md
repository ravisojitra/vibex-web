---
name: dodopayments
description: Accept global payments with Dodo Payments. Use for checkout sessions, subscriptions, one-time payments, usage-based billing, and payment processing for digital products. Ideal for SaaS, AI apps, and international payments.
category: integration
requires: DODO_PAYMENTS_API_KEY
tags: [payments, checkout, subscriptions, billing, saas, global-payments]
scripts:
  - file: test-api-key.js
    description: Verify API key and check account status
    trigger: preflight
  - file: get-account-info.js
    description: Get comprehensive account info, environment, and configuration summary
    trigger: preflight
  - file: get-products.js
    description: List all products with pricing structure (one-time vs recurring)
    trigger: preflight
  - file: get-customers.js
    description: List customers and understand customer data structure
  - file: get-subscriptions.js
    description: List subscriptions with status breakdown and patterns
  - file: get-payments.js
    description: List recent payments with status and amount breakdown
  - file: get-webhook-events.js
    description: List webhook events and check delivery status
  - file: get-disputes.js
    description: Check for open disputes that need attention
  - file: get-refunds.js
    description: List refunds and refund patterns
  - file: get-addons.js
    description: List subscription addons
  - file: get-license-keys.js
    description: List license keys for software licensing products
  - file: test-checkout-flow.js
    description: Test checkout session creation to verify integration
---

# Dodo Payments Integration

Dodo Payments is a global payment platform designed for digital products, SaaS, and AI applications. It supports one-time payments, subscriptions, and usage-based billing with built-in checkout and customer portal.

## Pre-flight Check

Before writing any code, verify your API key works:

```bash
node .skills/integrations/dodopayments/scripts/test-api-key.js
```

---

## Quick Start

Install the SDK and Next.js adaptor:
```bash
npm install dodopayments @dodopayments/nextjs
```

For client-side checkout overlay (optional):
```bash
npm install dodopayments-checkout
```

## Environment Variables

```env
DODO_PAYMENTS_API_KEY=your_api_key
DODO_PAYMENTS_WEBHOOK_KEY=your_webhook_secret
DODO_PAYMENTS_ENVIRONMENT=test_mode  # or live_mode
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Initialize Client

```typescript
// lib/dodo.ts
import DodoPayments from 'dodopayments';

export const dodo = new DodoPayments({
  bearerToken: process.env.DODO_PAYMENTS_API_KEY!,
  environment: process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode' || 'test_mode',
});
```

---

## Core Methods Overview

### 1. Checkout Sessions - Create Payment Link

Create a checkout session for one-time or subscription payments.

```typescript
// app/api/checkout/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { productId, quantity = 1 } = await request.json();

    const session = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity }],
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
      payment_link: true,
    });

    return NextResponse.json({
      checkout_url: session.url,
      session_id: session.session_id,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
```

**Response Structure:**
```typescript
interface CheckoutSession {
  session_id: string;
  url: string;           // Redirect user here for payment
  expires_at: string;
  status: 'pending' | 'completed' | 'expired';
}
```

### 2. Payments - List and Retrieve

```typescript
// List all payments with auto-pagination
for await (const payment of dodo.payments.list()) {
  console.log(payment.payment_id, payment.status, payment.total_amount);
}

// Get single payment
const payment = await dodo.payments.retrieve('pay_123');
```

**Payment Response:**
```typescript
interface Payment {
  payment_id: string;
  business_id: string;
  customer: {
    customer_id: string;
    email: string;
    name: string;
  };
  total_amount: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled';
  product_cart: Array<{
    product_id: string;
    quantity: number;
  }>;
  created_at: string;
  metadata?: Record<string, string>;
}
```

### 3. Subscriptions - Create and Manage

```typescript
// app/api/subscribe/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { productId, customerId } = await request.json();

    const session = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer_id: customerId,
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?success=true`,
      payment_link: true,
    });

    return NextResponse.json({ checkout_url: session.url });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create subscription' },
      { status: 500 }
    );
  }
}

// List subscriptions
for await (const sub of dodo.subscriptions.list()) {
  console.log(sub.subscription_id, sub.status);
}

// Get subscription details
const subscription = await dodo.subscriptions.retrieve('sub_123');

// Cancel subscription
await dodo.subscriptions.update('sub_123', {
  status: 'cancelled',
});
```

**Subscription Response:**
```typescript
interface Subscription {
  subscription_id: string;
  customer_id: string;
  product_id: string;
  status: 'active' | 'on_hold' | 'cancelled' | 'paused';
  recurring_interval: 'day' | 'week' | 'month' | 'year';
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  cancelled_at?: string;
  started_at: string;
  ends_at?: string;
  metadata?: Record<string, string>;
}
```

### 4. Products - Create and Manage

```typescript
// Create a product
const product = await dodo.products.create({
  name: 'Pro Plan',
  description: 'Full access to all features',
  price: {
    amount: 2999, // $29.99 in cents
    currency: 'USD',
    type: 'recurring',
    recurring_interval: 'month',
  },
});

// List products
for await (const product of dodo.products.list()) {
  console.log(product.product_id, product.name, product.price);
}

// Get product
const product = await dodo.products.retrieve('prod_123');
```

### 5. Customers - Create and Manage

```typescript
// Create a customer
const customer = await dodo.customers.create({
  email: 'user@example.com',
  name: 'John Doe',
  metadata: { userId: 'user_123' },
});

// Get customer
const customer = await dodo.customers.retrieve('cust_123');

// List customers
for await (const customer of dodo.customers.list()) {
  console.log(customer.customer_id, customer.email);
}
```

### 6. Refunds - Process Refunds

```typescript
// Create a refund
const refund = await dodo.refunds.create({
  payment_id: 'pay_123',
  amount: 1000, // Partial refund of $10.00
  reason: 'customer_request',
});

// Get refund status
const refund = await dodo.refunds.retrieve('ref_123');
```

---

## Using Next.js Adaptor (Recommended)

The `@dodopayments/nextjs` package provides pre-built route handlers.

### Checkout Handler

```typescript
// app/api/checkout/[...slug]/route.ts
import { DodoCheckoutHandler } from '@dodopayments/nextjs';

export const { GET, POST } = DodoCheckoutHandler({
  apiKey: process.env.DODO_PAYMENTS_API_KEY!,
  environment: process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode',
  returnUrl: process.env.NEXT_PUBLIC_APP_URL!,
});
```

**Usage:**
- `GET /api/checkout?productId=prod_123` - Static checkout
- `POST /api/checkout` with `{ productId, quantity }` - Dynamic checkout

### Webhook Handler

```typescript
// app/api/webhooks/dodo/route.ts
import { DodoWebhookHandler } from '@dodopayments/nextjs';

export const POST = DodoWebhookHandler({
  webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY!,

  onPaymentSucceeded: async (payload) => {
    const { payment_id, customer, total_amount } = payload.data;
    console.log(`Payment ${payment_id} succeeded for ${customer.email}`);
    // Update user subscription status in database
  },

  onPaymentFailed: async (payload) => {
    const { payment_id, customer } = payload.data;
    console.log(`Payment ${payment_id} failed for ${customer.email}`);
    // Send notification, update status
  },

  onSubscriptionActive: async (payload) => {
    const { subscription_id, customer_id, product_id } = payload.data;
    console.log(`Subscription ${subscription_id} is now active`);
    // Grant access to features
  },

  onSubscriptionOnHold: async (payload) => {
    const { subscription_id, customer_id } = payload.data;
    console.log(`Subscription ${subscription_id} is on hold`);
    // Limit access, send reminder
  },

  onRefundSucceeded: async (payload) => {
    const { refund_id, payment_id, amount } = payload.data;
    console.log(`Refund ${refund_id} completed for payment ${payment_id}`);
    // Update records
  },

  onDisputeOpened: async (payload) => {
    const { dispute_id, payment_id, reason } = payload.data;
    console.log(`Dispute ${dispute_id} opened for ${payment_id}: ${reason}`);
    // Alert team
  },
});
```

### Customer Portal Handler

```typescript
// app/api/customer-portal/route.ts
import { DodoCustomerPortalHandler } from '@dodopayments/nextjs';

export const { GET, POST } = DodoCustomerPortalHandler({
  apiKey: process.env.DODO_PAYMENTS_API_KEY!,
  environment: process.env.DODO_PAYMENTS_ENVIRONMENT as 'test_mode' | 'live_mode',
  returnUrl: process.env.NEXT_PUBLIC_APP_URL!,
});
```

**Usage:**
```typescript
// Redirect to customer portal
const response = await fetch(`/api/customer-portal?customer_id=${customerId}`);
const { url } = await response.json();
window.location.href = url;
```

---

## Client-Side Checkout Button

```typescript
// components/checkout-button.tsx
'use client';

import { useState } from 'react';

interface CheckoutButtonProps {
  productId: string;
  quantity?: number;
  children: React.ReactNode;
}

export function CheckoutButton({ productId, quantity = 1, children }: CheckoutButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity }),
      });

      const { checkout_url, error } = await response.json();

      if (error) throw new Error(error);

      window.location.href = checkout_url;
    } catch (error) {
      console.error('Checkout error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleCheckout} disabled={loading}>
      {loading ? 'Loading...' : children}
    </button>
  );
}
```

---

## Overlay Checkout (Client-Side)

For an overlay checkout experience without redirect:

```typescript
// components/overlay-checkout.tsx
'use client';

import { useEffect } from 'react';
import { DodoPayments } from 'dodopayments-checkout';

export function useCheckout() {
  useEffect(() => {
    DodoPayments.Initialize({
      mode: process.env.NEXT_PUBLIC_DODO_ENVIRONMENT === 'live_mode' ? 'live' : 'test',
      displayType: 'overlay',
      onEvent: (event) => {
        switch (event.type) {
          case 'checkout.opened':
            console.log('Checkout opened');
            break;
          case 'checkout.closed':
            console.log('Checkout closed');
            break;
          case 'checkout.status':
            if (event.data.status === 'succeeded') {
              // Handle success
              window.location.href = '/success';
            }
            break;
          case 'checkout.error':
            console.error('Checkout error:', event.data);
            break;
        }
      },
    });
  }, []);

  const openCheckout = async (productId: string) => {
    // Get checkout URL from your API
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId }),
    });

    const { checkout_url } = await response.json();

    // Open overlay
    DodoPayments.Checkout.open({ checkoutUrl: checkout_url });
  };

  return { openCheckout };
}
```

---

## Server Actions Pattern

```typescript
// actions/payments.ts
'use server';

import { dodo } from '@/lib/dodo';

export async function createCheckoutSession(productId: string, quantity = 1) {
  const session = await dodo.checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
    payment_link: true,
  });

  return { checkout_url: session.url };
}

export async function getSubscriptionStatus(customerId: string) {
  const subscriptions = [];

  for await (const sub of dodo.subscriptions.list({ customer_id: customerId })) {
    subscriptions.push(sub);
  }

  return subscriptions.find(s => s.status === 'active') || null;
}

export async function cancelSubscription(subscriptionId: string) {
  await dodo.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });

  return { success: true };
}
```

---

## Usage-Based Billing

For metered/usage-based subscriptions:

```typescript
// Track usage
await dodo.usageRecords.create({
  subscription_id: 'sub_123',
  quantity: 100,
  description: 'API calls',
  timestamp: new Date().toISOString(),
});
```

---

## Available References

- `references/webhooks.md` - Complete webhook event handling and payloads
- `references/subscriptions.md` - Subscription management and lifecycle
- `references/checkout.md` - Checkout widget (overlay and inline) integration
- `references/supabase-edge.md` - Edge function pattern for Expo/mobile apps

## Available Scripts

### Preflight Scripts (Run before writing code)

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/test-api-key.js` | Verify API key works | **First - validates credentials** |
| `scripts/get-account-info.js` | Comprehensive account overview | **Setup - shows what's configured** |
| `scripts/get-products.js` | List all products and pricing | **Setup - needed for checkout** |

### Discovery Scripts (Understand existing configuration)

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/get-customers.js` | List customers and structure | Modifying customer handling |
| `scripts/get-subscriptions.js` | Active subscriptions and patterns | Adding subscription features |
| `scripts/get-payments.js` | Payment history and status | Debugging payment issues |
| `scripts/get-webhook-events.js` | Webhook events and delivery status | Setting up or debugging webhooks |
| `scripts/get-disputes.js` | Open disputes needing attention | Before any integration work |
| `scripts/get-refunds.js` | Refund history and patterns | Adding refund functionality |
| `scripts/get-addons.js` | Subscription addons | Adding addon features |
| `scripts/get-license-keys.js` | License keys (software products) | Software licensing features |

### Validation Scripts (Verify integration works)

| Script | Description | When to Run |
|--------|-------------|-------------|
| `scripts/test-checkout-flow.js` | Test checkout session creation | **After setup - verify it works** |

## Important Notes

- **Use test mode for development**: Set `DODO_PAYMENTS_ENVIRONMENT=test_mode`
- **Always verify webhook signatures**: Use the adaptor or verify manually with `DODO_PAYMENTS_WEBHOOK_KEY`
- **Store customer IDs**: Link Dodo customer IDs with your user database
- **Handle all webhook events**: Especially `payment.failed` and `subscription.on_hold`
- **Products are pre-created**: Create products in Dodo dashboard or via API before checkout
- **Global payments**: Supports 190+ countries with local payment methods
- **Rate limits**: Check your plan limits with the test script
