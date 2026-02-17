#!/usr/bin/env node
/**
 * Dodo Payments License Keys Fetcher
 * Lists license keys for software licensing products
 *
 * Usage: node get-license-keys.js
 * Requires: DODO_PAYMENTS_API_KEY environment variable
 *
 * Output: JSON with license key info (for software products)
 */

async function getLicenseKeys() {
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
    const response = await fetch('https://api.dodopayments.com/license-keys?limit=50', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));

      // License keys might not be enabled
      if (response.status === 404 || response.status === 400) {
        console.log(JSON.stringify({
          success: true,
          has_license_keys: false,
          license_keys: [],
          note: 'License keys not configured. This feature is for software licensing.',
          when_to_use: 'Enable license keys on products that need activation codes (desktop software, plugins, etc.)',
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
    const licenseKeys = data.items || data.data || [];

    // Analyze license key patterns
    const statusCounts = {};
    licenseKeys.forEach(key => {
      const status = key.status || 'unknown';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const activeKeys = licenseKeys.filter(k => k.status === 'active');
    const revokedKeys = licenseKeys.filter(k => k.status === 'revoked');

    const result = {
      success: true,
      has_license_keys: true,
      total_fetched: licenseKeys.length,
      status_breakdown: statusCounts,
      summary: {
        active: activeKeys.length,
        revoked: revokedKeys.length,
      },
      recent_keys: licenseKeys.slice(0, 10).map(k => ({
        license_key_id: k.license_key_id || k.id,
        key: k.key ? `${k.key.substring(0, 8)}...` : 'hidden',  // Partial for security
        status: k.status,
        customer_id: k.customer_id,
        product_id: k.product_id,
        activations: k.activations_count || 0,
        max_activations: k.max_activations || 'unlimited',
        expires_at: k.expires_at,
        created_at: k.created_at,
      })),
      usage_notes: {
        validate: 'POST /license-keys/validate with { key, instance_id }',
        activate: 'POST /license-keys/activate with { key, instance_name }',
        deactivate: 'POST /license-keys/deactivate with { key, instance_id }',
        revoke: 'dodo.licenseKeys.update(license_key_id, { status: "revoked" })',
      },
      webhook_events: [
        'license_key.created - New license issued after purchase',
        'license_key.updated - License status changed',
      ],
      note: licenseKeys.length === 0
        ? 'No license keys found. Enable license keys on products for software licensing.'
        : `Found ${licenseKeys.length} license key(s).`,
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

getLicenseKeys();
