#!/usr/bin/env node
/**
 * Dodo Payments Checkout Flow Tester
 * Tests checkout session creation to verify integration works
 *
 * Usage: node test-checkout-flow.js [product_id]
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with checkout session details and verification status
 */

async function testCheckoutFlow() {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const productId = process.argv[2]; // Optional: pass product_id as argument

  if (!apiKey) {
    console.log(JSON.stringify({
      success: false,
      error: 'DODO_PAYMENTS_API_KEY environment variable is not set',
      help: 'Get your API key from https://dashboard.dodopayments.com',
    }, null, 2));
    process.exit(1);
  }

  try {
    // First, get products to find one to test with
    let testProductId = productId;

    if (!testProductId) {
      const productsResponse = await fetch('https://api.dodopayments.com/products?limit=10', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!productsResponse.ok) {
        console.log(JSON.stringify({
          success: false,
          error: 'Failed to fetch products',
          status: productsResponse.status,
          help: 'Create at least one product in Dodo dashboard before testing checkout',
        }, null, 2));
        process.exit(1);
      }

      const productsData = await productsResponse.json();
      const products = productsData.items || productsData.data || [];

      if (products.length === 0) {
        console.log(JSON.stringify({
          success: false,
          error: 'No products found',
          help: 'Create at least one product in Dodo dashboard before testing checkout',
          dashboard: 'https://dashboard.dodopayments.com/products',
        }, null, 2));
        process.exit(1);
      }

      // Find an active (non-archived) product
      const activeProduct = products.find(p => !p.is_archived) || products[0];
      testProductId = activeProduct.product_id || activeProduct.id;
    }

    // Create a test checkout session
    const checkoutResponse = await fetch('https://api.dodopayments.com/checkout-sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_cart: [{ product_id: testProductId, quantity: 1 }],
        success_url: 'https://example.com/success',
        cancel_url: 'https://example.com/cancel',
        payment_link: true,
      }),
    });

    if (!checkoutResponse.ok) {
      const error = await checkoutResponse.json().catch(() => ({}));
      console.log(JSON.stringify({
        success: false,
        error: error.message || 'Failed to create checkout session',
        status: checkoutResponse.status,
        product_id_used: testProductId,
        help: 'Check if the product exists and is not archived',
      }, null, 2));
      process.exit(1);
    }

    const session = await checkoutResponse.json();

    const result = {
      success: true,
      message: 'Checkout flow is working correctly!',
      test_session: {
        session_id: session.session_id || session.id,
        checkout_url: session.url,
        product_id: testProductId,
        expires_at: session.expires_at,
        status: session.status || 'created',
      },
      verification: {
        api_key_valid: true,
        products_accessible: true,
        checkout_creation: true,
        payment_link_generation: !!session.url,
      },
      next_steps: [
        'Open the checkout_url in a browser to test the full checkout experience',
        'Use test card 4242 4242 4242 4242 with any future expiry and CVC',
        'Verify webhook receives payment.succeeded event',
      ],
      integration_ready: true,
      implementation_pattern: `
// Create checkout in your API route:
const session = await dodo.checkoutSessions.create({
  product_cart: [{ product_id: '${testProductId}', quantity: 1 }],
  success_url: \`\${process.env.NEXT_PUBLIC_APP_URL}/success\`,
  payment_link: true,
});
return { checkout_url: session.url };
      `.trim(),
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

testCheckoutFlow();
