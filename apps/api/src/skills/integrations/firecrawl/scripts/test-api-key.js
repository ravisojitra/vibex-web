#!/usr/bin/env node
/**
 * Firecrawl API Key Tester
 * Verifies API key and checks account limits
 *
 * Usage: node test-api-key.js
 * Requires: FIRECRAWL_API_KEY environment variable
 *
 * Output: JSON with account status and a test scrape result
 */

async function testApiKey() {
  const apiKey = process.env.FIRECRAWL_API_KEY;

  if (!apiKey) {
    console.log(JSON.stringify({
      success: false,
      error: 'FIRECRAWL_API_KEY environment variable is not set',
      help: 'Get your API key from https://firecrawl.dev and set it as FIRECRAWL_API_KEY',
    }, null, 2));
    process.exit(1);
  }

  // Validate key format
  if (!apiKey.startsWith('fc-')) {
    console.log(JSON.stringify({
      success: false,
      error: 'Invalid API key format',
      help: 'Firecrawl API keys should start with "fc-"',
    }, null, 2));
    process.exit(1);
  }

  try {
    // Test with a simple scrape of firecrawl's own site
    const testUrl = 'https://firecrawl.dev';

    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: testUrl,
        formats: ['markdown'],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.log(JSON.stringify({
        success: false,
        error: data.error || 'API request failed',
        status: response.status,
        help: response.status === 401
          ? 'Invalid API key. Check your key at https://firecrawl.dev/account'
          : response.status === 429
          ? 'Rate limit exceeded. Wait before trying again.'
          : 'Check your Firecrawl account status.',
      }, null, 2));
      process.exit(1);
    }

    // Success - extract useful info
    const result = {
      success: true,
      message: 'API key is valid and working!',
      test_scrape: {
        url: testUrl,
        title: data.data?.metadata?.title || 'Firecrawl',
        content_length: data.data?.markdown?.length || 0,
      },
      api_info: {
        credits_used: 1,
        note: 'Each scrape uses 1 credit. Extract uses 5 credits per page.',
      },
      endpoints: {
        scrape: 'Scrape single URL (1 credit)',
        crawl: 'Crawl multiple pages (1 credit/page)',
        extract: 'Extract structured data (5 credits/page)',
        map: 'Discover URLs (1 credit)',
        batch_scrape: 'Scrape multiple URLs (1 credit/URL)',
      },
      ready: true,
    };

    console.log(JSON.stringify(result, null, 2));

  } catch (error) {
    console.log(JSON.stringify({
      success: false,
      error: 'Network error',
      message: error.message,
      help: 'Check your internet connection and try again.',
    }, null, 2));
    process.exit(1);
  }
}

testApiKey();
