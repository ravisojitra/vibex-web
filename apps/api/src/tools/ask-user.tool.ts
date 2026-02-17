import { tool } from 'ai';
import { z } from 'zod';

export const askUserTool = tool({
    description: `Ask the user for input by generating a dynamic form with various field types.

Use this tool when you need to gather information from the user through structured forms.

Supported field types:
- checkbox: Multiple selections from a list of options
- radio: Single selection from a list of options
- select: Dropdown single selection
- text: Short text input
- textarea: Long text input

Best practices:
- Use checkbox for multi-select (e.g., "Which screens do you want?")
- Use radio for yes/no or single choice (e.g., "Enable database?")
- Use select for picking one option from many (e.g., "Which AI provider?")
- Avoid text/textarea when possible - prefer structured options

DO NOT use this for:
- API keys or credentials (use ask_environmental_variables instead)`,
    inputSchema: z.object({
        title: z.string().describe('Title/heading for the form'),
        description: z.string().optional().describe('Optional description or context for the form'),
        fields: z.array(z.object({
            id: z.string().describe('Unique identifier for the field (use snake_case like "selected_screens")'),
            label: z.string().describe('Label/question for the field'),
            type: z.enum(['checkbox', 'radio', 'select', 'text', 'textarea']).describe('Type of form field'),
            options: z.array(z.object({
                label: z.string().describe('Display text for the option'),
                value: z.string().describe('Value to be submitted, should never be empty.'),
            })).optional().describe('Options for checkbox/radio/select fields (required for these types)'),
            placeholder: z.string().optional().describe('Placeholder text for text/textarea fields'),
        })).min(1).describe('Array of form fields to display'),
    }),
    providerOptions: {
        anthropic: {
            cacheControl: { type: 'ephemeral' },
        },
    }
});
