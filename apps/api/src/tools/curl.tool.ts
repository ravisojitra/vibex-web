import { tool } from 'ai';
import { z } from 'zod';

export const curlTool = tool({
    description: `Execute HTTP requests using curl to test API endpoints and external services.
Primarily used for testing Next.js API routes during development.

By default, uses http://localhost:3000 as the base URL for relative paths.
You can also specify full URLs to test external APIs or services.`,
    inputSchema: z.object({
        url: z.string().describe(`The URL to request. Can be:
 - Relative path (e.g., "/api/users") - will use localhost:3000 as base
 - Full URL (e.g., "http://localhost:3000/api/users")
 - External URL (e.g., "https://api.example.com/data")`),
        method: z.string().default('GET').describe('HTTP method (GET, POST, PUT, DELETE, PATCH). Defaults to GET.'),
        data: z.string().optional().describe(`JSON data to send with request (for POST/PUT/PATCH). Should be valid JSON string.
  Example: '{"name": "John", "age": 30}'`),
        headers: z.string().optional().describe(`Additional headers as newline-separated string.
    Example: "Content-Type: application/json\\nAuthorization: Bearer token"`),
    }),
    execute: async ({ url, method, data, headers }) => {
        // TODO: Implement curl
        return { success: true, response: '' };
    },
});

