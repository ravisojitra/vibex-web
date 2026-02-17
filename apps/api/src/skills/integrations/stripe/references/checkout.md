# Stripe Checkout Customization

## Custom Checkout with Line Items

```typescript
// app/api/checkout/route.ts
import { stripe } from '@/lib/stripe';

export async function POST(request: Request) {
  const { items, customerEmail } = await request.json();

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customerEmail,
    line_items: items.map((item: any) => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.name,
          description: item.description,
          images: item.images,
        },
        unit_amount: item.price * 100, // Convert to cents
      },
      quantity: item.quantity,
    })),
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/cart`,
    metadata: {
      orderId: item.orderId,
    },
  });

  return Response.json({ url: session.url });
}
```

## Checkout with Shipping

```typescript
const session = await stripe.checkout.sessions.create({
  mode: 'payment',
  line_items: [...],
  shipping_address_collection: {
    allowed_countries: ['US', 'CA', 'GB'],
  },
  shipping_options: [
    {
      shipping_rate_data: {
        type: 'fixed_amount',
        fixed_amount: { amount: 0, currency: 'usd' },
        display_name: 'Free shipping',
        delivery_estimate: {
          minimum: { unit: 'business_day', value: 5 },
          maximum: { unit: 'business_day', value: 7 },
        },
      },
    },
    {
      shipping_rate_data: {
        type: 'fixed_amount',
        fixed_amount: { amount: 1500, currency: 'usd' },
        display_name: 'Express shipping',
        delivery_estimate: {
          minimum: { unit: 'business_day', value: 1 },
          maximum: { unit: 'business_day', value: 2 },
        },
      },
    },
  ],
  success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
  cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/cart`,
});
```

## Checkout with Discounts

```typescript
// First, create a coupon in Stripe Dashboard or via API
const coupon = await stripe.coupons.create({
  percent_off: 20,
  duration: 'once',
});

// Then create a promotion code
const promoCode = await stripe.promotionCodes.create({
  coupon: coupon.id,
  code: 'SAVE20',
});

// Allow promo codes in checkout
const session = await stripe.checkout.sessions.create({
  mode: 'payment',
  line_items: [...],
  allow_promotion_codes: true, // Users can enter promo codes
  success_url: `${process.env.NEXT_PUBLIC_APP_URL}/success`,
  cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/cart`,
});
```

## Verify Checkout Session (Success Page)

```typescript
// app/success/page.tsx
import { stripe } from '@/lib/stripe';

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: { session_id: string };
}) {
  const session = await stripe.checkout.sessions.retrieve(
    searchParams.session_id,
    { expand: ['line_items', 'customer'] }
  );

  return (
    <div>
      <h1>Payment Successful!</h1>
      <p>Order ID: {session.metadata?.orderId}</p>
      <p>Amount: ${(session.amount_total! / 100).toFixed(2)}</p>
    </div>
  );
}
```

## Embedded Checkout

```typescript
// Server: Create checkout session with ui_mode: 'embedded'
const session = await stripe.checkout.sessions.create({
  ui_mode: 'embedded',
  mode: 'payment',
  line_items: [...],
  return_url: `${process.env.NEXT_PUBLIC_APP_URL}/return?session_id={CHECKOUT_SESSION_ID}`,
});

return Response.json({ clientSecret: session.client_secret });
```

```typescript
// Client: Embed checkout form
'use client';

import { loadStripe } from '@stripe/stripe-js';
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout,
} from '@stripe/react-stripe-js';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

export function CheckoutForm() {
  const fetchClientSecret = async () => {
    const response = await fetch('/api/checkout/embedded', { method: 'POST' });
    const { clientSecret } = await response.json();
    return clientSecret;
  };

  return (
    <EmbeddedCheckoutProvider
      stripe={stripePromise}
      options={{ fetchClientSecret }}
    >
      <EmbeddedCheckout />
    </EmbeddedCheckoutProvider>
  );
}
```
