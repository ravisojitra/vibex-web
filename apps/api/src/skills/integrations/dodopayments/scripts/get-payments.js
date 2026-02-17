#!/usr/bin/env node
/**
 * Dodo Payments - Payments Fetcher
 * Lists recent payments to understand payment patterns and status
 *
 * Usage: node get-payments.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with payment history, status breakdown, and patterns
 */

async function getPayments() {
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
    const response = await fetch('https://api.dodopayments.com/payments?limit=50', {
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
    const payments = data.items || data.data || [];

    // Analyze payment patterns
    const statusCounts = {};
    const currencyCounts = {};
    let totalAmount = 0;
    let successfulPayments = 0;

    payments.forEach(payment => {
      const status = payment.status || 'unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;

      const currency = payment.currency || 'USD';
      currencyCounts[currency] = (currencyCounts[currency] || 0) + 1;

      if (status === 'succeeded') {
        totalAmount += payment.total_amount || 0;
        successfulPayments++;
      }
    });

    const failedPayments = payments.filter(p => p.status === 'failed');
    const recentSuccessful = payments.filter(p => p.status === 'succeeded').slice(0, 5);

    const result = {
      success: true,
      total_fetched: payments.length,
      status_breakdown: statusCounts,
      currency_breakdown: currencyCounts,
      summary: {
        successful_payments: successfulPayments,
        failed_payments: failedPayments.length,
        total_successful_amount: totalAmount,
        total_successful_display: `${(totalAmount / 100).toFixed(2)} (in smallest currency unit)`,
      },
      recent_successful: recentSuccessful.map(p => ({
        payment_id: p.payment_id || p.id,
        amount: p.total_amount,
        currency: p.currency,
        display: `${(p.total_amount / 100).toFixed(2)} ${p.currency}`,
        customer_email: p.customer?.email,
        subscription_id: p.subscription_id,
        created_at: p.created_at,
      })),
      recent_failed: failedPayments.slice(0, 5).map(p => ({
        payment_id: p.payment_id || p.id,
        amount: p.total_amount,
        customer_email: p.customer?.email,
        failure_reason: p.failure_reason || 'Unknown',
        created_at: p.created_at,
      })),
      usage_notes: {
        list: 'for await (const payment of dodo.payments.list()) { ... }',
        retrieve: 'dodo.payments.retrieve(payment_id)',
        refund: 'dodo.refunds.create({ payment_id, amount, reason })',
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

getPayments();
