#!/usr/bin/env node
/**
 * Dodo Payments Refunds Fetcher
 * Lists refunds to understand refund patterns
 *
 * Usage: node get-refunds.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with refund history and patterns
 */

async function getRefunds() {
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
    const response = await fetch('https://api.dodopayments.com/refunds?limit=50', {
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
    const refunds = data.items || data.data || [];

    // Analyze refund patterns
    const statusCounts = {};
    const reasonCounts = {};
    let totalRefunded = 0;

    refunds.forEach(refund => {
      const status = refund.status || 'unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;

      const reason = refund.reason || 'unspecified';
      reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;

      if (status === 'succeeded') {
        totalRefunded += refund.amount || 0;
      }
    });

    const succeededRefunds = refunds.filter(r => r.status === 'succeeded');
    const failedRefunds = refunds.filter(r => r.status === 'failed');

    const result = {
      success: true,
      total_fetched: refunds.length,
      status_breakdown: statusCounts,
      reason_breakdown: reasonCounts,
      summary: {
        total_refunded: totalRefunded,
        total_refunded_display: `${(totalRefunded / 100).toFixed(2)}`,
        succeeded: succeededRefunds.length,
        failed: failedRefunds.length,
      },
      recent_refunds: refunds.slice(0, 10).map(r => ({
        refund_id: r.refund_id || r.id,
        payment_id: r.payment_id,
        amount: r.amount,
        display: `${(r.amount / 100).toFixed(2)} ${r.currency || 'USD'}`,
        status: r.status,
        reason: r.reason,
        created_at: r.created_at,
      })),
      failed_refunds: failedRefunds.slice(0, 5).map(r => ({
        refund_id: r.refund_id || r.id,
        payment_id: r.payment_id,
        amount: r.amount,
        failure_reason: r.failure_reason || 'Unknown',
      })),
      usage_notes: {
        create_full_refund: 'dodo.refunds.create({ payment_id })',
        create_partial_refund: 'dodo.refunds.create({ payment_id, amount: 1000 })',
        retrieve: 'dodo.refunds.retrieve(refund_id)',
        reasons: ['customer_request', 'duplicate', 'fraudulent', 'requested_by_customer'],
      },
      webhook_events: [
        'refund.succeeded - Update records, may need to revoke access',
        'refund.failed - Notify team, may need manual intervention',
      ],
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

getRefunds();
