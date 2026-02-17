import { tool } from 'ai';
import { z } from 'zod';

export const gatherRequirementsTool = tool({
    description: `Gather requirements from the user by displaying a dynamic form.

Use this tool when you need to gather specific information from the user by asking dynamic questions.
`,
    inputSchema: z.object({
        title: z.string().describe('Title of the form'),
        fields: z.array(z.object({
            id: z.string().describe('Unique identifier for the field'),
            label: z.string().describe('Label/question for the field'),
            type: z.enum(['text', 'textarea', 'number', 'select', 'checkbox', 'radio', 'date', 'email', 'url', 'tel']).describe('Type of input field'),
            required: z.boolean().optional().describe('Whether the field is required'),
            options: z.array(z.object({
                label: z.string(),
                value: z.string()
            })).optional().describe('Options for select/radio/checkbox fields'),
        })).describe('Array of fields to display in the form'),
    }),
    needsApproval: true,
    execute: async ({ title, fields }) => {
        return {
            title,
            fields,
            message: 'Please provide the following information',
        };
    },
});
