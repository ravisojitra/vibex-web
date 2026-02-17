#!/usr/bin/env node
/**
 * Dodo Payments Webhook Events Fetcher
 * Lists recent webhook events to understand what's being captured
 *
 * Usage: node get-webhook-events.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with webhook events, types, and delivery status
 */

async function getWebhookEvents() {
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
    const response = await fetch('https://api.dodopayments.com/webhook-events?limit=50', {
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
        note: response.status === 404 ? 'Webhook events endpoint may not be available or no webhooks configured' : undefined,
      }, null, 2));
      process.exit(1);
    }

    const data = await response.json();
    const events = data.items || data.data || [];

    // Analyze event types
    const eventTypeCounts = {};
    const deliveryStatusCounts = { succeeded: 0, failed: 0, pending: 0 };

    events.forEach(event => {
      const type = event.type || event.event_type || 'unknown';
      eventTypeCounts[type] = (eventTypeCounts[type] || 0) + 1;

      const status = event.delivery_status || event.status || 'unknown';
      if (status === 'succeeded' || status === 'delivered') {
        deliveryStatusCounts.succeeded++;
      } else if (status === 'failed') {
        deliveryStatusCounts.failed++;
      } else {
        deliveryStatusCounts.pending++;
      }
    });

    const failedEvents = events.filter(e =>
      e.delivery_status === 'failed' || e.status === 'failed'
    );

    const result = {
      success: true,
      total_fetched: events.length,
      event_type_breakdown: eventTypeCounts,
      delivery_status: deliveryStatusCounts,
      failed_deliveries: failedEvents.length,
      recent_events: events.slice(0, 10).map(e => ({
        event_id: e.event_id || e.id,
        type: e.type || e.event_type,
        created_at: e.created_at,
        delivery_status: e.delivery_status || e.status,
      })),
      failed_events: failedEvents.slice(0, 5).map(e => ({
        event_id: e.event_id || e.id,
        type: e.type || e.event_type,
        created_at: e.created_at,
        error: e.error || e.failure_reason,
        note: 'Check webhook endpoint configuration',
      })),
      all_webhook_event_types: [
        'payment.succeeded',
        'payment.failed',
        'payment.processing',
        'payment.cancelled',
        'subscription.active',
        'subscription.on_hold',
        'subscription.renewed',
        'subscription.cancelled',
        'refund.succeeded',
        'refund.failed',
        'dispute.opened',
        'dispute.won',
        'dispute.lost',
        'dispute.expired',
        'dispute.accepted',
        'dispute.cancelled',
        'dispute.challenged',
        'license_key.created',
        'license_key.updated',
      ],
      setup_notes: {
        webhook_key: 'Set DODO_PAYMENTS_WEBHOOK_KEY env variable for signature verification',
        endpoint: 'Configure webhook URL in Dodo dashboard: https://yourapp.com/api/webhooks/dodo',
        adaptor: 'Use @dodopayments/nextjs DodoWebhookHandler for easy setup',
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

getWebhookEvents();
