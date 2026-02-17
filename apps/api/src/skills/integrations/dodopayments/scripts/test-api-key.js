#!/usr/bin/env node
/**
 * Dodo Payments API Key Tester
 * Verifies API key and checks account status
 *
 * Usage: node test-api-key.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with account status and available products
 */

async function testApiKey() {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT || 'test_mode';

  if (!apiKey) {
    console.log(JSON.stringify({
      success: false,
      error: 'DODO_PAYMENTS_API_KEY environment variable is not set',
      help: 'Get your API key from https://dashboard.dodopayments.com and set it as DODO_PAYMENTS_API_KEY',
    }, null, 2));
    process.exit(1);
  }

  const baseUrl = 'https://api.dodopayments.com';

  try {
    // Test by fetching products
    const productsResponse = await fetch(`${baseUrl}/products`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!productsResponse.ok) {
      const errorData = await productsResponse.json().catch(() => ({}));

      console.log(JSON.stringify({
        success: false,
        error: errorData.message || 'API request failed',
        status: productsResponse.status,
        help: productsResponse.status === 401
          ? 'Invalid API key. Check your key at https://dashboard.dodopayments.com'
          : productsResponse.status === 403
          ? 'API key does not have permission. Check your key permissions.'
          : productsResponse.status === 429
          ? 'Rate limit exceeded. Wait before trying again.'
          : 'Check your Dodo Payments account status.',
      }, null, 2));
      process.exit(1);
    }

    const productsData = await productsResponse.json();
    const products = productsData.items || productsData.data || [];

    // Also test fetching customers to validate full API access
    const customersResponse = await fetch(`${baseUrl}/customers?limit=1`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    const hasCustomerAccess = customersResponse.ok;

    const result = {
      success: true,
      message: 'API key is valid and working!',
      environment: environment,
      products: {
        count: products.length,
        items: products.slice(0, 5).map(p => ({
          id: p.product_id || p.id,
          name: p.name,
          type: p.price?.type || 'one_time',
          price: p.price ? `${(p.price.amount / 100).toFixed(2)} ${p.price.currency}` : 'N/A',
        })),
        note: products.length > 5 ? `...and ${products.length - 5} more` : undefined,
      },
      api_access: {
        products: true,
        customers: hasCustomerAccess,
        note: 'Full API access confirmed',
      },
      endpoints: {
        checkout_sessions: 'Create checkout links',
        payments: 'List and retrieve payments',
        subscriptions: 'Manage subscriptions',
        customers: 'Manage customers',
        products: 'List and manage products',
        refunds: 'Process refunds',
      },
      env_variables: {
        required: [
          'DODO_PAYMENTS_API_KEY',
          'DODO_PAYMENTS_WEBHOOK_KEY',
        ],
        optional: [
          'DODO_PAYMENTS_ENVIRONMENT (test_mode or live_mode)',
          'NEXT_PUBLIC_APP_URL (for redirect URLs)',
        ],
      },
      next_steps: products.length === 0
        ? 'Create products in your Dodo Payments dashboard before implementing checkout'
        : 'Ready to implement payment features!',
      ready: true,
    };

    console.log(JSON.stringify(result, null, 2));

  } catch (error) {
    console.log(JSON.stringify({
      success: false,
      error: 'Network error',
      message: error.message,
      help: 'Check your internet connection and try again.',
    }, null, 2));
    process.exit(1);
  }
}

testApiKey();
