# Dodo Payments Supabase Edge Functions Reference

Pattern for integrating Dodo Payments with Expo/React Native apps using Supabase Edge Functions.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│   Expo App      │────▶│  Supabase Edge Fn    │────▶│  Dodo Payments  │
│  (React Native) │◀────│  (Deno)              │◀────│  API            │
└─────────────────┘     └──────────────────────┘     └─────────────────┘
                               │
                               ▼
                        ┌──────────────────┐
                        │  Supabase DB     │
                        │  (Postgres)      │
                        └──────────────────┘
```

---

## Environment Setup

Set these secrets in your Supabase project:

```bash
supabase secrets set DODO_PAYMENTS_API_KEY=your_api_key
supabase secrets set DODO_PAYMENTS_WEBHOOK_KEY=your_webhook_secret
supabase secrets set DODO_PAYMENTS_ENVIRONMENT=test_mode
```

---

## Edge Function: Create Checkout

```typescript
// supabase/functions/create-checkout/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get user from JWT
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { productId, quantity = 1, returnUrl } = await req.json();

    // Get or create Dodo customer
    const { data: profile } = await supabase
      .from('profiles')
      .select('dodo_customer_id')
      .eq('id', user.id)
      .single();

    let customerId = profile?.dodo_customer_id;

    if (!customerId) {
      // Create customer in Dodo
      const customerResponse = await fetch('https://api.dodopayments.com/customers', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${Deno.env.get('DODO_PAYMENTS_API_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: user.email,
          name: user.user_metadata?.full_name || user.email,
          metadata: { supabase_user_id: user.id },
        }),
      });

      const customer = await customerResponse.json();
      customerId = customer.customer_id;

      // Save to profile
      await supabase
        .from('profiles')
        .update({ dodo_customer_id: customerId })
        .eq('id', user.id);
    }

    // Create checkout session
    const checkoutResponse = await fetch('https://api.dodopayments.com/checkout-sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('DODO_PAYMENTS_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity }],
        customer_id: customerId,
        success_url: returnUrl || 'myapp://payment-success',
        cancel_url: returnUrl || 'myapp://payment-cancelled',
        payment_link: true,
        metadata: {
          supabase_user_id: user.id,
        },
      }),
    });

    const session = await checkoutResponse.json();

    return new Response(
      JSON.stringify({ checkout_url: session.url, session_id: session.session_id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Checkout error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to create checkout' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## Edge Function: Webhook Handler

```typescript
// supabase/functions/dodo-webhook/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { hmac } from 'https://deno.land/x/hmac@v2.0.1/mod.ts';

serve(async (req) => {
  try {
    const body = await req.text();
    const signature = req.headers.get('webhook-signature');

    // Verify signature
    const webhookKey = Deno.env.get('DODO_PAYMENTS_WEBHOOK_KEY')!;
    const expectedSignature = hmac('sha256', webhookKey, body, 'utf8', 'hex');

    if (signature !== expectedSignature) {
      console.error('Invalid webhook signature');
      return new Response('Invalid signature', { status: 400 });
    }

    const payload = JSON.parse(body);
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    switch (payload.type) {
      case 'payment.succeeded':
        await handlePaymentSucceeded(supabase, payload);
        break;
      case 'subscription.active':
        await handleSubscriptionActive(supabase, payload);
        break;
      case 'subscription.on_hold':
        await handleSubscriptionOnHold(supabase, payload);
        break;
      case 'subscription.cancelled':
        await handleSubscriptionCancelled(supabase, payload);
        break;
      default:
        console.log('Unhandled event:', payload.type);
    }

    return new Response('OK', { status: 200 });
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response('Webhook error', { status: 500 });
  }
});

async function handlePaymentSucceeded(supabase: any, payload: any) {
  const { payment_id, customer, total_amount, subscription_id } = payload.data;

  // Find user by customer ID
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('dodo_customer_id', customer.customer_id)
    .single();

  if (!profile) {
    console.error('User not found for customer:', customer.customer_id);
    return;
  }

  // Record payment
  await supabase.from('payments').insert({
    user_id: profile.id,
    payment_id,
    amount: total_amount,
    currency: payload.data.currency,
    subscription_id,
    status: 'succeeded',
  });
}

async function handleSubscriptionActive(supabase: any, payload: any) {
  const { subscription_id, customer_id, product_id, current_period_end } = payload.data;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('dodo_customer_id', customer_id)
    .single();

  if (!profile) return;

  await supabase
    .from('profiles')
    .update({
      subscription_id,
      subscription_status: 'active',
      product_id,
      subscription_expires_at: current_period_end,
      is_pro: true,
    })
    .eq('id', profile.id);
}

async function handleSubscriptionOnHold(supabase: any, payload: any) {
  const { customer_id } = payload.data;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('dodo_customer_id', customer_id)
    .single();

  if (!profile) return;

  await supabase
    .from('profiles')
    .update({
      subscription_status: 'on_hold',
      is_pro: false,
    })
    .eq('id', profile.id);
}

async function handleSubscriptionCancelled(supabase: any, payload: any) {
  const { customer_id, ends_at } = payload.data;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('dodo_customer_id', customer_id)
    .single();

  if (!profile) return;

  await supabase
    .from('profiles')
    .update({
      subscription_status: 'cancelled',
      subscription_expires_at: ends_at,
      // Keep is_pro true until ends_at
    })
    .eq('id', profile.id);
}
```

---

## Edge Function: Get Subscription Status

```typescript
// supabase/functions/subscription-status/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_id, subscription_status, product_id, subscription_expires_at, is_pro')
      .eq('id', user.id)
      .single();

    return new Response(
      JSON.stringify({
        hasSubscription: !!profile?.subscription_id,
        status: profile?.subscription_status || null,
        productId: profile?.product_id || null,
        expiresAt: profile?.subscription_expires_at || null,
        isPro: profile?.is_pro || false,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to get status' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## Edge Function: Customer Portal

```typescript
// supabase/functions/customer-portal/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('dodo_customer_id')
      .eq('id', user.id)
      .single();

    if (!profile?.dodo_customer_id) {
      return new Response(
        JSON.stringify({ error: 'No customer found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { returnUrl } = await req.json();

    // Create customer portal session
    const response = await fetch('https://api.dodopayments.com/customer-portal/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('DODO_PAYMENTS_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customer_id: profile.dodo_customer_id,
        return_url: returnUrl || 'myapp://settings',
      }),
    });

    const session = await response.json();

    return new Response(
      JSON.stringify({ url: session.url }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to create portal session' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

---

## Database Schema

```sql
-- Add columns to profiles table
ALTER TABLE profiles ADD COLUMN dodo_customer_id TEXT UNIQUE;
ALTER TABLE profiles ADD COLUMN subscription_id TEXT;
ALTER TABLE profiles ADD COLUMN subscription_status TEXT;
ALTER TABLE profiles ADD COLUMN product_id TEXT;
ALTER TABLE profiles ADD COLUMN subscription_expires_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN is_pro BOOLEAN DEFAULT FALSE;

-- Create payments table
CREATE TABLE payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_id TEXT NOT NULL UNIQUE,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  subscription_id TEXT,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Users can view their own payments
CREATE POLICY "Users can view own payments" ON payments
  FOR SELECT USING (auth.uid() = user_id);
```

---

## Expo/React Native Client

### API Client

```typescript
// lib/api.ts
import { supabase } from './supabase';

export async function createCheckout(productId: string): Promise<{ checkout_url: string }> {
  const { data, error } = await supabase.functions.invoke('create-checkout', {
    body: { productId, returnUrl: 'myapp://payment-success' },
  });

  if (error) throw error;
  return data;
}

export async function getSubscriptionStatus() {
  const { data, error } = await supabase.functions.invoke('subscription-status');

  if (error) throw error;
  return data;
}

export async function getCustomerPortalUrl(): Promise<{ url: string }> {
  const { data, error } = await supabase.functions.invoke('customer-portal', {
    body: { returnUrl: 'myapp://settings' },
  });

  if (error) throw error;
  return data;
}
```

### Payment Screen

```typescript
// screens/PaymentScreen.tsx
import { useState } from 'react';
import { View, Text, Button, ActivityIndicator } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { createCheckout } from '../lib/api';

export function PaymentScreen({ route }: { route: { params: { productId: string } } }) {
  const [loading, setLoading] = useState(false);
  const { productId } = route.params;

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const { checkout_url } = await createCheckout(productId);

      // Open in-app browser
      await WebBrowser.openBrowserAsync(checkout_url, {
        dismissButtonStyle: 'close',
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
      });
    } catch (error) {
      console.error('Checkout error:', error);
      Alert.alert('Error', 'Failed to start checkout');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
      <Text style={{ fontSize: 24, textAlign: 'center', marginBottom: 20 }}>
        Complete Your Purchase
      </Text>
      {loading ? (
        <ActivityIndicator size="large" />
      ) : (
        <Button title="Proceed to Checkout" onPress={handleCheckout} />
      )}
    </View>
  );
}
```

### Subscription Hook

```typescript
// hooks/useSubscription.ts
import { useEffect, useState } from 'react';
import { getSubscriptionStatus } from '../lib/api';

interface SubscriptionState {
  hasSubscription: boolean;
  status: string | null;
  isPro: boolean;
  isLoading: boolean;
}

export function useSubscription() {
  const [state, setState] = useState<SubscriptionState>({
    hasSubscription: false,
    status: null,
    isPro: false,
    isLoading: true,
  });

  useEffect(() => {
    async function fetchStatus() {
      try {
        const data = await getSubscriptionStatus();
        setState({
          hasSubscription: data.hasSubscription,
          status: data.status,
          isPro: data.isPro,
          isLoading: false,
        });
      } catch (error) {
        console.error('Failed to fetch subscription:', error);
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    }

    fetchStatus();
  }, []);

  return state;
}
```

---

## Deep Linking Setup

Configure your `app.json` for deep links:

```json
{
  "expo": {
    "scheme": "myapp",
    "ios": {
      "associatedDomains": ["applinks:yourdomain.com"]
    },
    "android": {
      "intentFilters": [
        {
          "action": "VIEW",
          "data": [{ "scheme": "myapp" }],
          "category": ["BROWSABLE", "DEFAULT"]
        }
      ]
    }
  }
}
```

Handle deep links:

```typescript
// App.tsx
import { useEffect } from 'react';
import * as Linking from 'expo-linking';

export default function App() {
  useEffect(() => {
    const handleDeepLink = ({ url }: { url: string }) => {
      if (url.includes('payment-success')) {
        // Navigate to success screen
        navigation.navigate('PaymentSuccess');
      } else if (url.includes('payment-cancelled')) {
        // Handle cancellation
        navigation.navigate('Pricing');
      }
    };

    Linking.addEventListener('url', handleDeepLink);

    return () => {
      // Cleanup
    };
  }, []);

  return <Navigation />;
}
```

---

## Important Notes

- **Use Service Role Key for webhooks** - never expose it to client
- **Deep links must be configured** for return URLs to work on mobile
- **Test with test_mode** before production
- **Handle network failures gracefully** on mobile
- **Cache subscription status** to reduce API calls
- **Webhook endpoint must be public** - add to Supabase Edge Functions
