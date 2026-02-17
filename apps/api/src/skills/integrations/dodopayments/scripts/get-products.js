#!/usr/bin/env node
/**
 * Dodo Payments Products Fetcher
 * Lists all products to understand pricing structure and product types
 *
 * Usage: node get-products.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with all products, their types (one-time vs recurring), and pricing
 */

async function getProducts() {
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
    const response = await fetch('https://api.dodopayments.com/products', {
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
    const products = data.items || data.data || [];

    // Categorize products
    const oneTimeProducts = products.filter(p => p.price?.type === 'one_time' || !p.price?.recurring_interval);
    const subscriptionProducts = products.filter(p => p.price?.type === 'recurring' || p.price?.recurring_interval);

    const result = {
      success: true,
      total_products: products.length,
      summary: {
        one_time_products: oneTimeProducts.length,
        subscription_products: subscriptionProducts.length,
      },
      products: products.map(p => ({
        product_id: p.product_id || p.id,
        name: p.name,
        description: p.description,
        type: p.price?.type || (p.price?.recurring_interval ? 'recurring' : 'one_time'),
        price: p.price ? {
          amount: p.price.amount,
          currency: p.price.currency,
          display: `${(p.price.amount / 100).toFixed(2)} ${p.price.currency}`,
          recurring_interval: p.price.recurring_interval || null,
        } : null,
        is_archived: p.is_archived || false,
        created_at: p.created_at,
      })),
      one_time_products: oneTimeProducts.map(p => ({
        id: p.product_id || p.id,
        name: p.name,
        price: p.price ? `${(p.price.amount / 100).toFixed(2)} ${p.price.currency}` : 'N/A',
      })),
      subscription_products: subscriptionProducts.map(p => ({
        id: p.product_id || p.id,
        name: p.name,
        price: p.price ? `${(p.price.amount / 100).toFixed(2)} ${p.price.currency}/${p.price.recurring_interval}` : 'N/A',
        interval: p.price?.recurring_interval,
      })),
      usage_notes: {
        checkout: 'Use product_id in checkout session: dodo.checkoutSessions.create({ product_cart: [{ product_id, quantity }] })',
        create_product: 'Create via dashboard or API: dodo.products.create({ name, price: { amount, currency, type } })',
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

getProducts();
