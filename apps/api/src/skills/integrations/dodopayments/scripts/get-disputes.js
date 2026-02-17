#!/usr/bin/env node
/**
 * Dodo Payments Disputes Fetcher
 * Lists disputes to check for any that need attention
 *
 * Usage: node get-disputes.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with disputes and their status
 */

async function getDisputes() {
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
    const response = await fetch('https://api.dodopayments.com/disputes?limit=50', {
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
    const disputes = data.items || data.data || [];

    // Analyze disputes
    const statusCounts = {};
    disputes.forEach(dispute => {
      const status = dispute.status || 'unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const openDisputes = disputes.filter(d =>
      d.status === 'opened' || d.status === 'open' || d.status === 'needs_response'
    );
    const wonDisputes = disputes.filter(d => d.status === 'won');
    const lostDisputes = disputes.filter(d => d.status === 'lost');

    const result = {
      success: true,
      total_fetched: disputes.length,
      status_breakdown: statusCounts,
      summary: {
        open_disputes: openDisputes.length,
        won: wonDisputes.length,
        lost: lostDisputes.length,
        attention_needed: openDisputes.length > 0,
      },
      open_disputes: openDisputes.map(d => ({
        dispute_id: d.dispute_id || d.id,
        payment_id: d.payment_id,
        amount: d.amount,
        reason: d.reason,
        status: d.status,
        evidence_due_by: d.evidence_due_by,
        created_at: d.created_at,
        action_required: 'Submit evidence before deadline',
      })),
      recent_resolved: [...wonDisputes, ...lostDisputes].slice(0, 5).map(d => ({
        dispute_id: d.dispute_id || d.id,
        payment_id: d.payment_id,
        amount: d.amount,
        status: d.status,
        resolved_at: d.resolved_at || d.updated_at,
      })),
      webhook_events: [
        'dispute.opened - Alert team immediately',
        'dispute.won - Update records',
        'dispute.lost - Refund already processed by Dodo',
        'dispute.expired - Evidence deadline passed',
        'dispute.challenged - You submitted evidence',
      ],
      notes: disputes.length === 0
        ? 'No disputes found - great job!'
        : openDisputes.length > 0
          ? `${openDisputes.length} dispute(s) need attention!`
          : 'All disputes have been resolved',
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

getDisputes();
