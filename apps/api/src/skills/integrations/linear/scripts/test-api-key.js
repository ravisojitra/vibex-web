#!/usr/bin/env node
/**
 * Linear API Credentials Tester
 * Verifies API key or access token and checks organization/team access
 *
 * Usage: node test-api-key.js
 * Requires: LINEAR_API_KEY or LINEAR_ACCESS_TOKEN environment variable
 *
 * Output: JSON with account status, organization info, and available teams
 */

async function testCredentials() {
  const apiKey = process.env.LINEAR_API_KEY;
  const accessToken = process.env.LINEAR_ACCESS_TOKEN;

  // Check if any credential is provided
  if (!apiKey && !accessToken) {
    console.log(JSON.stringify({
      success: false,
      error: 'No Linear credentials found',
      help: 'Set either LINEAR_API_KEY or LINEAR_ACCESS_TOKEN environment variable',
      options: {
        api_key: {
          description: 'Personal API key for your Linear account',
          how_to_get: 'Linear Settings > API > Personal API keys',
          docs: 'https://linear.app/developers/api-keys',
        },
        access_token: {
          description: 'OAuth access token for user-connected integrations',
          how_to_get: 'Obtained via OAuth flow after user authorization',
          docs: 'https://developers.linear.app/docs/oauth/authentication',
        },
      },
    }, null, 2));
    process.exit(1);
  }

  // Determine which credential to use (prefer API key if both are set)
  const token = apiKey || accessToken;
  const authType = apiKey ? 'api_key' : 'access_token';

  try {
    // GraphQL query to fetch viewer, organization, and teams
    const query = `
      query TestCredentials {
        viewer {
          id
          name
          email
          admin
        }
        organization {
          id
          name
          urlKey
          userCount
        }
        teams {
          nodes {
            id
            name
            key
            issueCount
          }
        }
      }
    `;

    const response = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        'Authorization': token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
    });

    const data = await response.json();

    // Check for GraphQL errors
    if (data.errors) {
      const errorMessage = data.errors[0]?.message || 'Unknown GraphQL error';
      const errorCode = data.errors[0]?.extensions?.code;

      console.log(JSON.stringify({
        success: false,
        error: errorMessage,
        code: errorCode,
        auth_type: authType,
        help: errorCode === 'AUTHENTICATION_ERROR'
          ? authType === 'api_key'
            ? 'Invalid API key. Generate a new key at Linear Settings > API > Personal API keys'
            : 'Invalid or expired access token. Re-authenticate the user via OAuth.'
          : errorCode === 'RATELIMITED'
          ? 'Rate limit exceeded. Wait before trying again (1,500 requests/hour limit).'
          : 'Check your Linear account status and credentials.',
      }, null, 2));
      process.exit(1);
    }

    if (!response.ok) {
      console.log(JSON.stringify({
        success: false,
        error: 'API request failed',
        status: response.status,
        auth_type: authType,
        help: response.status === 401
          ? authType === 'api_key'
            ? 'Invalid API key. Check your key at Linear Settings > API'
            : 'Invalid or expired access token. Re-authenticate via OAuth.'
          : response.status === 429
          ? 'Rate limit exceeded. Wait before trying again.'
          : 'Check your Linear account status.',
      }, null, 2));
      process.exit(1);
    }

    // Success - extract useful info
    const { viewer, organization, teams } = data.data;

    const result = {
      success: true,
      message: 'Linear credentials are valid and working!',
      auth_type: authType,
      auth_type_description: authType === 'api_key'
        ? 'Personal API Key'
        : 'OAuth Access Token',
      viewer: {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
        is_admin: viewer.admin,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        url_key: organization.urlKey,
        user_count: organization.userCount,
        workspace_url: `https://linear.app/${organization.urlKey}`,
      },
      teams: teams.nodes.map(team => ({
        id: team.id,
        name: team.name,
        key: team.key,
        issue_count: team.issueCount,
      })),
      api_info: {
        rate_limit: '1,500 requests/hour',
        complexity_limit: '250,000 points/hour',
        docs: 'https://linear.app/developers',
      },
      sdk: {
        install: 'npm install @linear/sdk',
        usage: authType === 'api_key'
          ? `
import { LinearClient } from '@linear/sdk';
const linear = new LinearClient({ apiKey: process.env.LINEAR_API_KEY });
          `.trim()
          : `
import { LinearClient } from '@linear/sdk';
const linear = new LinearClient({ accessToken: process.env.LINEAR_ACCESS_TOKEN });
          `.trim(),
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

testCredentials();
