#!/usr/bin/env node
/**
 * Dodo Payments Addons Fetcher
 * Lists addons available for subscription products
 *
 * Usage: node get-addons.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with addon list and configuration
 */

async function getAddons() {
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
    const response = await fetch('https://api.dodopayments.com/addons?limit=50', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));

      // Addons might not be used if no subscription products
      if (response.status === 404) {
        console.log(JSON.stringify({
          success: true,
          total_addons: 0,
          addons: [],
          note: 'No addons configured. Addons are optional extras for subscription products.',
          usage: 'Create addons in dashboard or via dodo.addons.create()',
        }, null, 2));
        return;
      }

      console.log(JSON.stringify({
        success: false,
        error: error.message || `API request failed with status ${response.status}`,
        status: response.status,
      }, null, 2));
      process.exit(1);
    }

    const data = await response.json();
    const addons = data.items || data.data || [];

    const result = {
      success: true,
      total_addons: addons.length,
      addons: addons.map(addon => ({
        addon_id: addon.addon_id || addon.id,
        name: addon.name,
        description: addon.description,
        price: addon.price ? {
          amount: addon.price.amount,
          currency: addon.price.currency,
          display: `${(addon.price.amount / 100).toFixed(2)} ${addon.price.currency}`,
          type: addon.price.type,
          recurring_interval: addon.price.recurring_interval,
        } : null,
        is_archived: addon.is_archived || false,
      })),
      usage_notes: {
        create: 'dodo.addons.create({ name, price: { amount, currency, type } })',
        add_to_subscription: 'Include addon_id in checkout or subscription update',
        list: 'dodo.addons.list()',
      },
      note: addons.length === 0
        ? 'No addons configured. Addons are optional extras that can be added to subscriptions.'
        : `Found ${addons.length} addon(s) available for subscription products.`,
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

getAddons();
