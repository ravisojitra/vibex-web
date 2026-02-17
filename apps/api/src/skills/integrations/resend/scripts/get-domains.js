#!/usr/bin/env node
/**
 * Resend Domain Fetcher
 * Fetches verified domains from Resend API to determine correct 'from' address
 *
 * Usage: node get-domains.js
 * Requires: RESEND_API_KEY environment variable
 *
 * Output: JSON with domain information for email sending
 */

async function fetchDomains() {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.log(JSON.stringify({
      error: 'RESEND_API_KEY environment variable is not set',
      domains: [],
      verified_domains: [],
      recommended_from: 'onboarding@resend.dev',
      note: 'Set RESEND_API_KEY to fetch your verified domains'
    }, null, 2));
    process.exit(1);
  }

  try {
    const response = await fetch('https://api.resend.com/domains', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const error = await response.json();
      console.log(JSON.stringify({
        error: 'Failed to fetch domains from Resend API',
        status: response.status,
        details: error,
        domains: [],
        verified_domains: [],
        recommended_from: 'onboarding@resend.dev'
      }, null, 2));
      process.exit(1);
    }

    const data = await response.json();
    const domains = data.data || [];

    // Filter verified domains
    const verifiedDomains = domains
      .filter(d => d.status === 'verified')
      .map(d => d.name);

    // Determine recommended from address
    const recommendedFrom = verifiedDomains.length > 0
      ? `noreply@${verifiedDomains[0]}`
      : 'onboarding@resend.dev';

    const result = {
      success: true,
      domains: domains.map(d => ({
        id: d.id,
        name: d.name,
        status: d.status,
        region: d.region,
        created_at: d.created_at
      })),
      verified_domains: verifiedDomains,
      recommended_from: recommendedFrom,
      note: verifiedDomains.length > 0
        ? `Use "${recommendedFrom}" or any address @${verifiedDomains[0]} for the 'from' field`
        : 'No verified domains found. Use "onboarding@resend.dev" for testing only (limited to your own email).'
    };

    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.log(JSON.stringify({
      error: 'Network error fetching domains',
      message: error.message,
      domains: [],
      verified_domains: [],
      recommended_from: 'onboarding@resend.dev'
    }, null, 2));
    process.exit(1);
  }
}

fetchDomains();
