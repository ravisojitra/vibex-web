#!/usr/bin/env node
/**
 * Dodo Payments Account Info Fetcher
 * Gets business/account information and environment details
 *
 * Usage: node get-account-info.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with account info, environment, and configuration summary
 */

async function getAccountInfo() {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT || 'test_mode';

  if (!apiKey) {
    console.log(JSON.stringify({
      success: false,
      error: 'DODO_PAYMENTS_API_KEY environment variable is not set',
      help: 'Get your API key from https://dashboard.dodopayments.com',
    }, null, 2));
    process.exit(1);
  }

  const results = {
    success: true,
    environment: environment,
    api_key_prefix: apiKey.substring(0, 10) + '...',
    checks: {},
    summary: {},
  };

  // Check products
  try {
    const productsRes = await fetch('https://api.dodopayments.com/products?limit=100', {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    });
    if (productsRes.ok) {
      const data = await productsRes.json();
      const products = data.items || data.data || [];
      results.checks.products = true;
      results.summary.total_products = products.length;
      results.summary.subscription_products = products.filter(p =>
        p.price?.type === 'recurring' || p.price?.recurring_interval
      ).length;
      results.summary.one_time_products = products.filter(p =>
        p.price?.type === 'one_time' || !p.price?.recurring_interval
      ).length;
    }
  } catch (e) {
    results.checks.products = false;
  }

  // Check customers
  try {
    const customersRes = await fetch('https://api.dodopayments.com/customers?limit=1', {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    });
    results.checks.customers = customersRes.ok;
    if (customersRes.ok) {
      const data = await customersRes.json();
      results.summary.has_customers = (data.items || data.data || []).length > 0;
    }
  } catch (e) {
    results.checks.customers = false;
  }

  // Check subscriptions
  try {
    const subsRes = await fetch('https://api.dodopayments.com/subscriptions?limit=10', {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    });
    results.checks.subscriptions = subsRes.ok;
    if (subsRes.ok) {
      const data = await subsRes.json();
      const subs = data.items || data.data || [];
      results.summary.active_subscriptions = subs.filter(s => s.status === 'active').length;
    }
  } catch (e) {
    results.checks.subscriptions = false;
  }

  // Check payments
  try {
    const paymentsRes = await fetch('https://api.dodopayments.com/payments?limit=10', {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    });
    results.checks.payments = paymentsRes.ok;
    if (paymentsRes.ok) {
      const data = await paymentsRes.json();
      results.summary.has_payments = (data.items || data.data || []).length > 0;
    }
  } catch (e) {
    results.checks.payments = false;
  }

  // Determine integration status
  const allChecksPass = Object.values(results.checks).every(v => v);

  results.integration_status = {
    api_access: allChecksPass ? 'full' : 'partial',
    ready_for_checkout: results.summary.total_products > 0,
    ready_for_subscriptions: results.summary.subscription_products > 0,
    has_existing_data: results.summary.has_customers || results.summary.has_payments,
  };

  results.recommendations = [];

  if (results.summary.total_products === 0) {
    results.recommendations.push('Create products in Dodo dashboard before implementing checkout');
  }

  if (!process.env.DODO_PAYMENTS_WEBHOOK_KEY) {
    results.recommendations.push('Set DODO_PAYMENTS_WEBHOOK_KEY for webhook signature verification');
  }

  if (environment === 'test_mode') {
    results.recommendations.push('Using test_mode - switch to live_mode for production');
  }

  results.env_variables = {
    configured: {
      DODO_PAYMENTS_API_KEY: !!apiKey,
      DODO_PAYMENTS_ENVIRONMENT: !!process.env.DODO_PAYMENTS_ENVIRONMENT,
      DODO_PAYMENTS_WEBHOOK_KEY: !!process.env.DODO_PAYMENTS_WEBHOOK_KEY,
    },
    required: [
      'DODO_PAYMENTS_API_KEY',
      'DODO_PAYMENTS_WEBHOOK_KEY',
    ],
    optional: [
      'DODO_PAYMENTS_ENVIRONMENT (defaults to test_mode)',
      'NEXT_PUBLIC_APP_URL (for redirect URLs)',
    ],
  };

  console.log(JSON.stringify(results, null, 2));
}

getAccountInfo();
