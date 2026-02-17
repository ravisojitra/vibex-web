#!/usr/bin/env node
/**
 * Dodo Payments Subscriptions Fetcher
 * Lists subscriptions to understand subscription patterns and status
 *
 * Usage: node get-subscriptions.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with subscription list, status breakdown, and patterns
 */

async function getSubscriptions() {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;

  if (!apiKey) {
    console.log(JSON.stringify({
      success: false,
      error: 'DODO_PAYMENTS_API_KEY environment variable is not set',
      help: 'Get your API key from https://dashboard.dodopayments.com',
    }, null, 2));
    process.exit(1);
  }

  try {
    const response = await fetch('https://api.dodopayments.com/subscriptions?limit=50', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.log(JSON.stringify({
        success: false,
        error: error.message || `API request failed with status ${response.status}`,
        status: response.status,
      }, null, 2));
      process.exit(1);
    }

    const data = await response.json();
    const subscriptions = data.items || data.data || [];

    // Analyze subscription patterns
    const statusCounts = {};
    const intervalCounts = {};
    const productCounts = {};

    subscriptions.forEach(sub => {
      // Count by status
      const status = sub.status || 'unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;

      // Count by interval
      const interval = sub.recurring_interval || 'unknown';
      intervalCounts[interval] = (intervalCounts[interval] || 0) + 1;

      // Count by product
      const productId = sub.product_id || 'unknown';
      productCounts[productId] = (productCounts[productId] || 0) + 1;
    });

    const activeSubscriptions = subscriptions.filter(s => s.status === 'active');
    const onHoldSubscriptions = subscriptions.filter(s => s.status === 'on_hold');
    const cancelledSubscriptions = subscriptions.filter(s => s.status === 'cancelled');

    const result = {
      success: true,
      total_fetched: subscriptions.length,
      status_breakdown: statusCounts,
      interval_breakdown: intervalCounts,
      product_breakdown: productCounts,
      summary: {
        active: activeSubscriptions.length,
        on_hold: onHoldSubscriptions.length,
        cancelled: cancelledSubscriptions.length,
      },
      active_subscriptions: activeSubscriptions.slice(0, 5).map(s => ({
        subscription_id: s.subscription_id || s.id,
        customer_id: s.customer_id,
        product_id: s.product_id,
        status: s.status,
        recurring_interval: s.recurring_interval,
        current_period_end: s.current_period_end,
        cancel_at_period_end: s.cancel_at_period_end || false,
      })),
      on_hold_subscriptions: onHoldSubscriptions.slice(0, 5).map(s => ({
        subscription_id: s.subscription_id || s.id,
        customer_id: s.customer_id,
        status: s.status,
        note: 'Payment likely failed - user should update payment method',
      })),
      webhook_events_to_handle: [
        'subscription.active - Grant/extend access',
        'subscription.on_hold - Limit access, notify user',
        'subscription.cancelled - Schedule access revocation',
        'subscription.renewed - Confirm renewal, extend access',
      ],
      usage_notes: {
        list: 'dodo.subscriptions.list({ customer_id })',
        retrieve: 'dodo.subscriptions.retrieve(subscription_id)',
        cancel: 'dodo.subscriptions.update(subscription_id, { cancel_at_period_end: true })',
        reactivate: 'dodo.subscriptions.update(subscription_id, { cancel_at_period_end: false })',
      },
    };

    console.log(JSON.stringify(result, null, 2));

  } catch (error) {
    console.log(JSON.stringify({
      success: false,
      error: 'Network error',
      message: error.message,
    }, null, 2));
    process.exit(1);
  }
}

getSubscriptions();
