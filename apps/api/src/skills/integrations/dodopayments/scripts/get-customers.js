#!/usr/bin/env node
/**
 * Dodo Payments Customers Fetcher
 * Lists customers to understand customer data structure
 *
 * Usage: node get-customers.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with customer list and structure info
 */

async function getCustomers() {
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
    const response = await fetch('https://api.dodopayments.com/customers?limit=20', {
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
    const customers = data.items || data.data || [];

    // Analyze customer data structure
    const sampleCustomer = customers[0] || null;
    const fields = sampleCustomer ? Object.keys(sampleCustomer) : [];

    const result = {
      success: true,
      total_fetched: customers.length,
      note: 'Showing up to 20 most recent customers',
      customer_fields: fields,
      sample_structure: sampleCustomer ? {
        customer_id: sampleCustomer.customer_id || sampleCustomer.id,
        email: sampleCustomer.email,
        name: sampleCustomer.name,
        has_metadata: !!sampleCustomer.metadata,
        metadata_keys: sampleCustomer.metadata ? Object.keys(sampleCustomer.metadata) : [],
        created_at: sampleCustomer.created_at,
      } : null,
      customers: customers.slice(0, 10).map(c => ({
        customer_id: c.customer_id || c.id,
        email: c.email,
        name: c.name,
        created_at: c.created_at,
      })),
      usage_notes: {
        create: 'dodo.customers.create({ email, name, metadata })',
        retrieve: 'dodo.customers.retrieve(customer_id)',
        link_to_user: 'Store customer_id in your user database to link payments',
        customer_portal: 'Create portal session: dodo.customerPortal.create({ customer_id })',
      },
      important: 'Link Dodo customer_id to your user database for subscription management',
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

getCustomers();
