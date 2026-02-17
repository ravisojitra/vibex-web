# Dodo Payments Checkout Reference

Complete guide to implementing checkout with Dodo Payments - redirect, overlay, and inline options.

## Checkout Types

| Type | Use Case | User Experience |
|------|----------|-----------------|
| **Redirect** | Default, most reliable | User redirects to Dodo checkout page |
| **Overlay** | In-app checkout | Modal/popup appears over your page |
| **Inline** | Seamless branding | Checkout embedded directly in your page |

---

## 1. Redirect Checkout (Default)

The simplest and most reliable option. Create a checkout session and redirect the user.

### Server-Side

```typescript
// app/api/checkout/route.ts
import { dodo } from '@/lib/dodo';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { productId, quantity = 1, customerId, metadata } = await request.json();

  try {
    const session = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity }],
      customer_id: customerId,  // Optional: link to existing customer
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing`,
      payment_link: true,
      metadata,
    });

    return NextResponse.json({ checkout_url: session.url });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout' },
      { status: 500 }
    );
  }
}
```

### Using Next.js Adaptor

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
- Static: `GET /api/checkout?productId=prod_123`
- Dynamic: `POST /api/checkout` with `{ productId, quantity }`

### Client-Side

```typescript
// components/checkout-button.tsx
'use client';

import { useState } from 'react';

export function CheckoutButton({
  productId,
  quantity = 1,
  children,
}: {
  productId: string;
  quantity?: number;
  children: React.ReactNode;
}) {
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

      // Redirect to checkout
      window.location.href = checkout_url;
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Failed to start checkout. Please try again.');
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

## 2. Overlay Checkout

Display checkout as a modal/popup without leaving your page.

### Installation

```bash
npm install dodopayments-checkout
```

### Initialization

```typescript
// lib/checkout.ts
import { DodoPayments } from 'dodopayments-checkout';

export function initializeCheckout() {
  DodoPayments.Initialize({
    mode: process.env.NEXT_PUBLIC_DODO_ENVIRONMENT === 'live_mode' ? 'live' : 'test',
    displayType: 'overlay',
    onEvent: (event) => {
      console.log('Checkout event:', event);
    },
  });
}
```

### React Hook

```typescript
// hooks/use-overlay-checkout.ts
'use client';

import { useEffect, useCallback, useState } from 'react';
import { DodoPayments } from 'dodopayments-checkout';

export function useOverlayCheckout() {
  const [isReady, setIsReady] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<string | null>(null);

  useEffect(() => {
    DodoPayments.Initialize({
      mode: process.env.NEXT_PUBLIC_DODO_ENVIRONMENT === 'live_mode' ? 'live' : 'test',
      displayType: 'overlay',
      onEvent: (event) => {
        switch (event.type) {
          case 'checkout.opened':
            setCheckoutStatus('opened');
            break;
          case 'checkout.closed':
            setCheckoutStatus('closed');
            break;
          case 'checkout.status':
            if (event.data.status === 'succeeded') {
              setCheckoutStatus('succeeded');
            }
            break;
          case 'checkout.error':
            setCheckoutStatus('error');
            console.error('Checkout error:', event.data);
            break;
        }
      },
    });
    setIsReady(true);
  }, []);

  const openCheckout = useCallback(async (productId: string, quantity = 1) => {
    if (!isReady) {
      console.warn('Checkout not initialized');
      return;
    }

    // Get checkout URL from your API
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, quantity }),
    });

    const { checkout_url, error } = await response.json();
    if (error) throw new Error(error);

    // Open overlay checkout
    DodoPayments.Checkout.open({ checkoutUrl: checkout_url });
  }, [isReady]);

  const closeCheckout = useCallback(() => {
    DodoPayments.Checkout.close();
  }, []);

  return {
    isReady,
    checkoutStatus,
    openCheckout,
    closeCheckout,
  };
}
```

### Usage in Component

```typescript
// components/pricing-page.tsx
'use client';

import { useOverlayCheckout } from '@/hooks/use-overlay-checkout';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function PricingPage() {
  const { openCheckout, checkoutStatus, isReady } = useOverlayCheckout();
  const router = useRouter();

  useEffect(() => {
    if (checkoutStatus === 'succeeded') {
      router.push('/success');
    }
  }, [checkoutStatus, router]);

  return (
    <div className="pricing-grid">
      <div className="plan">
        <h3>Pro Plan</h3>
        <p>$29.99/month</p>
        <button
          onClick={() => openCheckout('prod_pro_monthly')}
          disabled={!isReady}
        >
          Subscribe Now
        </button>
      </div>
    </div>
  );
}
```

---

## 3. Inline Checkout (Beta)

Embed checkout directly into your page for seamless branding.

### Setup

```typescript
// components/inline-checkout.tsx
'use client';

import { useEffect, useState } from 'react';
import { DodoPayments } from 'dodopayments-checkout';

interface InlineCheckoutProps {
  checkoutUrl: string;
  onSuccess?: () => void;
  onError?: (error: any) => void;
}

export function InlineCheckout({ checkoutUrl, onSuccess, onError }: InlineCheckoutProps) {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    DodoPayments.Initialize({
      mode: process.env.NEXT_PUBLIC_DODO_ENVIRONMENT === 'live_mode' ? 'live' : 'test',
      displayType: 'inline',
      onEvent: (event) => {
        switch (event.type) {
          case 'checkout.opened':
            setIsLoading(false);
            break;
          case 'checkout.status':
            if (event.data.status === 'succeeded') {
              onSuccess?.();
            }
            break;
          case 'checkout.error':
            onError?.(event.data);
            break;
        }
      },
    });

    // Open inline checkout
    DodoPayments.Checkout.open({
      checkoutUrl,
      elementId: 'checkout-container',
    });

    return () => {
      DodoPayments.Checkout.close();
    };
  }, [checkoutUrl, onSuccess, onError]);

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
          <p>Loading checkout...</p>
        </div>
      )}
      <div
        id="checkout-container"
        className="w-full min-h-[600px] border rounded-lg"
      />
    </div>
  );
}
```

### Usage

```typescript
// app/checkout/[productId]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { InlineCheckout } from '@/components/inline-checkout';

export default function CheckoutPage({ params }: { params: { productId: string } }) {
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    async function createSession() {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: params.productId }),
      });
      const { checkout_url } = await response.json();
      setCheckoutUrl(checkout_url);
    }

    createSession();
  }, [params.productId]);

  if (!checkoutUrl) {
    return <div>Creating checkout session...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Complete Your Purchase</h1>
      <InlineCheckout
        checkoutUrl={checkoutUrl}
        onSuccess={() => router.push('/success')}
        onError={(error) => console.error('Checkout failed:', error)}
      />
    </div>
  );
}
```

---

## Checkout Events Reference

| Event | Description |
|-------|-------------|
| `checkout.opened` | Checkout overlay/inline has been opened |
| `checkout.payment_page_opened` | Payment page is now displayed |
| `checkout.customer_details_submitted` | Customer and billing details submitted |
| `checkout.closed` | Checkout has been closed |
| `checkout.redirect` | Checkout will perform a redirect |
| `checkout.error` | An error occurred |
| `checkout.link_expired` | Checkout session has expired |
| `checkout.status` | Checkout status update (when manualRedirect enabled) |
| `checkout.redirect_requested` | Redirect requested (when manualRedirect enabled) |
| `checkout.breakdown` | Order breakdown/pricing update (for inline) |

---

## Checkout Session Options

```typescript
interface CheckoutSessionOptions {
  // Required
  product_cart: Array<{
    product_id: string;
    quantity: number;
  }>;

  // Optional
  customer_id?: string;           // Link to existing customer
  success_url?: string;           // Redirect URL after success
  cancel_url?: string;            // Redirect URL on cancel
  payment_link?: boolean;         // Generate payment link
  metadata?: Record<string, string>;  // Custom data to pass through

  // Discount
  discount_code?: string;         // Apply a discount code

  // Customization
  locale?: string;                // e.g., 'en', 'es', 'fr'
  allow_promotion_codes?: boolean;
}
```

---

## Success Page

Handle the return from checkout:

```typescript
// app/success/page.tsx
import { dodo } from '@/lib/dodo';

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: { session_id?: string };
}) {
  if (!searchParams.session_id) {
    return <div>Invalid session</div>;
  }

  // Optionally verify the session
  const session = await dodo.checkoutSessions.retrieve(searchParams.session_id);

  return (
    <div className="text-center p-8">
      <h1 className="text-3xl font-bold text-green-600">Payment Successful!</h1>
      <p className="mt-4">Thank you for your purchase.</p>
      <p className="text-sm text-gray-500">Session ID: {session.session_id}</p>
      <a href="/dashboard" className="mt-6 inline-block text-blue-600">
        Go to Dashboard
      </a>
    </div>
  );
}
```

---

## Cart/Multi-Product Checkout

```typescript
// Checkout with multiple products
const session = await dodo.checkoutSessions.create({
  product_cart: [
    { product_id: 'prod_base', quantity: 1 },
    { product_id: 'prod_addon_1', quantity: 2 },
    { product_id: 'prod_addon_2', quantity: 1 },
  ],
  success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
  payment_link: true,
});
```

---

## Important Notes

- **Overlay checkout requires client-side JS** - won't work with disabled JS
- **Inline checkout is in Beta** - test thoroughly before production
- **Always have a fallback** to redirect checkout
- **Success URL receives session_id** - verify on backend for security
- **Checkout sessions expire** - typically after 24 hours
- **Test with test mode** before going live
