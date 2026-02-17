import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const editFileTool = tool({
  description: `Use this tool to propose an edit to an existing file or create a new file.

If you are performing an edit follow these formatting rules:

- Abbreviate sections of the code in your response that will remain the same by replacing those sections with a comment like "// ... rest of code ...", "// ... keep existing code ...", "// ... code remains the same".

  - Be precise with the location of these comments within your edit snippet. A less intelligent model will use the context clues you provide to accurately merge your edit snippet.

  - If applicable, it can help to include some concise information about the specific code segments you wish to retain "// ... keep calculateTotalFunction ... ".

  - If you plan on deleting a section, you must provide the context to delete it. Some options:

      1. If the initial code is \`\`\`code \\n Block 1 \\n Block 2 \\n Block 3 \\n code\`\`\`, and you want to remove Block 2, you would output \`\`\`// ... keep existing code ... \\n Block 1 \\n Block 3 \\n // ... rest of code ...\`\`\`.

      2. If the initial code is \`\`\`code \\n Block \\n code\`\`\`, and you want to remove Block, you can also specify \`\`\`// ... keep existing code ... \\n // remove Block \\n // ... rest of code ...\`\`\`.

  - You must use the comment format applicable to the specific code provided to express these truncations.

  - Preserve the indentation and code structure of exactly how you believe the final code will look (do not output lines that will not be in the final code after they are merged).

  - Be as length efficient as possible without omitting key context.

To create a new file, simply specify the content of the file in the \`edit\` field.`,
  inputSchema: z.object({
    path: z.string().describe('The target file to modify. You must use an relative file path from the next.js project root directory.'),
    edit: z.string().describe('Only include the exact code lines that need modification. Do not include any code that stays the same - those sections should be marked with comments appropriate for the language, like: `// ... existing code ...`'),
  }),
  providerOptions: {
    anthropic: {
      cacheControl: { type: 'ephemeral' },
    },
  },

  execute: async ({ path, edit }, { experimental_context: context }) => {
    const { sandbox, fileChangesTracker } = context as AgentContext;

    try {
      // Read the existing file content
      let initialCode = '';
      try {
        initialCode = await sandbox.readFile(path);
      } catch (error) {
        // File doesn't exist, treat as new file creation
        console.log('Creating new file => ', path);
        await sandbox.uploadFile(path, edit);
        fileChangesTracker.set(path, { code: edit, action: 'create' });
        return { success: true, message: "File created successfully" };
      }

      // Call Relace API to merge the changes
      const url = process.env.RELACE_INSTANT_APPLY_URL || "https://instantapply.endpoint.relace.run/v1/code/apply";
      const apiKey = process.env.RELACE_API_KEY;

      const headers = {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      };

      const data = {
        initial_code: initialCode,
        edit_snippet: edit,
      };

      const response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(`Relace API error: ${result.error || response.statusText}`);
      }

      // Upload the merged code to the sandbox
      await sandbox.uploadFile(path, result.mergedCode);
      fileChangesTracker.set(path, { code: result.mergedCode, action: 'update' });
      return {
        success: true,
        message: "File edited successfully",
      };
    }
    catch (error) {
      console.log('Failed to edit file => ', path, error);
      return { success: false, message: error instanceof Error ? error.message : "Failed to edit file" };
    }
  },
});

