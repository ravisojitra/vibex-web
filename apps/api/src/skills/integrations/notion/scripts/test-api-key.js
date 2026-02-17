#!/usr/bin/env node
/**
 * Notion API Credentials Tester
 * Verifies API key or access token and checks workspace/page access
 *
 * Usage: node test-api-key.js
 * Requires: NOTION_API_KEY or NOTION_ACCESS_TOKEN environment variable
 *
 * Output: JSON with account status, user info, and accessible resources
 */

const NOTION_VERSION = '2022-06-28';
const NOTION_BASE_URL = 'https://api.notion.com/v1';

async function testCredentials() {
  const apiKey = process.env.NOTION_API_KEY;
  const accessToken = process.env.NOTION_ACCESS_TOKEN;

  // Check if any credential is provided
  if (!apiKey && !accessToken) {
    console.log(JSON.stringify({
      success: false,
      error: 'No Notion credentials found',
      help: 'Set either NOTION_API_KEY or NOTION_ACCESS_TOKEN environment variable',
      options: {
        api_key: {
          description: 'For internal integrations (your workspace)',
          how_to_get: 'https://www.notion.so/my-integrations → Create integration → Copy Internal Integration Token',
          format: 'Starts with "secret_"',
        },
        access_token: {
          description: 'For OAuth integrations (user-connected workspaces)',
          how_to_get: 'Obtained via OAuth flow after user authorization',
          format: 'Varies by OAuth implementation',
        },
      },
    }, null, 2));
    process.exit(1);
  }

  // Determine which credential to use (prefer API key if both are set)
  const token = apiKey || accessToken;
  const authType = apiKey ? 'api_key' : 'access_token';

  try {
    // Test 1: Get current user/bot info
    const userResponse = await fetch(`${NOTION_BASE_URL}/users/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
      },
    });

    if (!userResponse.ok) {
      const errorData = await userResponse.json().catch(() => ({}));

      if (userResponse.status === 401) {
        console.log(JSON.stringify({
          success: false,
          error: 'Invalid credentials',
          status: 401,
          message: errorData.message || 'The provided token is invalid or expired',
          auth_type: authType,
          help: authType === 'api_key'
            ? 'Verify your NOTION_API_KEY at https://www.notion.so/my-integrations'
            : 'The NOTION_ACCESS_TOKEN may be expired. Re-authenticate the user via OAuth.',
        }, null, 2));
        process.exit(1);
      }

      if (userResponse.status === 403) {
        console.log(JSON.stringify({
          success: false,
          error: 'Forbidden',
          status: 403,
          message: errorData.message || 'Integration lacks required capabilities',
          help: 'Ensure your integration has the necessary capabilities enabled in Notion settings.',
        }, null, 2));
        process.exit(1);
      }

      if (userResponse.status === 429) {
        console.log(JSON.stringify({
          success: false,
          error: 'Rate limited',
          status: 429,
          help: 'Too many requests. Wait a moment and try again. Rate limit: 3 requests/second average.',
        }, null, 2));
        process.exit(1);
      }

      console.log(JSON.stringify({
        success: false,
        error: 'API request failed',
        status: userResponse.status,
        message: errorData.message || 'Unknown error',
      }, null, 2));
      process.exit(1);
    }

    const userData = await userResponse.json();

    // Test 2: Search for accessible pages/databases (sample)
    const searchResponse = await fetch(`${NOTION_BASE_URL}/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        page_size: 5,
        sort: {
          direction: 'descending',
          timestamp: 'last_edited_time',
        },
      }),
    });

    let accessibleResources = { pages: [], databases: [] };

    if (searchResponse.ok) {
      const searchData = await searchResponse.json();

      for (const result of searchData.results) {
        if (result.object === 'page') {
          const title = result.properties?.title?.title?.[0]?.plain_text
            || result.properties?.Name?.title?.[0]?.plain_text
            || 'Untitled';
          accessibleResources.pages.push({
            id: result.id,
            title,
            url: result.url,
            last_edited: result.last_edited_time,
          });
        } else if (result.object === 'database') {
          const title = result.title?.[0]?.plain_text || 'Untitled Database';
          accessibleResources.databases.push({
            id: result.id,
            title,
            url: result.url,
            last_edited: result.last_edited_time,
          });
        }
      }
    }

    // Build success response
    const result = {
      success: true,
      message: 'Notion credentials are valid and working!',
      auth_type: authType,
      auth_type_description: authType === 'api_key'
        ? 'Internal Integration (workspace-level access)'
        : 'OAuth Access Token (user-connected workspace)',
      user: {
        id: userData.id,
        type: userData.type,
        name: userData.name,
        avatar_url: userData.avatar_url,
        ...(userData.type === 'bot' && userData.bot && {
          bot_owner: userData.bot.owner?.type,
          workspace_name: userData.bot.workspace_name,
        }),
        ...(userData.type === 'person' && userData.person && {
          email: userData.person.email,
        }),
      },
      accessible_resources: {
        note: 'Sample of recently edited pages/databases shared with this integration',
        pages: accessibleResources.pages,
        databases: accessibleResources.databases,
        total_sample: accessibleResources.pages.length + accessibleResources.databases.length,
      },
      api_info: {
        version: NOTION_VERSION,
        rate_limit: '3 requests/second average',
        docs: 'https://developers.notion.com',
      },
      sdk: {
        install: 'npm install @notionhq/client',
        usage: `
import { Client } from '@notionhq/client';

const notion = new Client({
  auth: process.env.${authType === 'api_key' ? 'NOTION_API_KEY' : 'NOTION_ACCESS_TOKEN'},
});
        `.trim(),
      },
      next_steps: authType === 'api_key'
        ? [
            'Share pages/databases with your integration in Notion (... menu → Add connections)',
            'Use database IDs from accessible_resources above',
            'Start building with the SDK',
          ]
        : [
            'Store the access token securely in your database',
            'Use the token to make API calls on behalf of the user',
            'Implement token refresh if using refresh tokens',
          ],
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
