/**
 * Centralized Message Conversion
 *
 * Single point for converting ChatMessage[] to ModelMessage[]
 * ALL transformation logic lives here - using AI SDK's convertDataPart
 */

import { convertToModelMessages } from 'ai';
import type { ModelMessage } from 'ai';
import type { ChatMessage } from '@/features/chat/chat.types';

// ============================================
// TYPES
// ============================================

/**
 * All supported data part types that can be transformed
 */
export type DataPartType =
    | 'data-refinement-element'
    | 'data-error-fix'
    | 'data-file-reference'
    | 'data-folder-reference'
    | 'data-file'
    | 'data-action-reference'
    | 'data-asset-reference';

export interface ConversionOptions {
    /**
     * Parts to EXCLUDE from transformation (they will use default handling)
     * Use this when the caller knows certain transformations shouldn't apply
     *
     * Example: If file is not a 'resource', exclude 'data-file' from transformation
     */
    excludeParts?: DataPartType[];
}

// ============================================
// MAIN CONVERSION FUNCTION
// ============================================

/**
 * Centralized conversion from ChatMessage[] to ModelMessage[]
 * ALL transformation logic lives here - called from one place only
 *
 * Handles all data-* parts via convertDataPart:
 * - data-refinement-element: Visual element editing instructions
 * - data-error-fix: Error fixing context
 * - data-file-reference: File reference with code
 * - data-folder-reference: Multiple files with code
 * - data-file: Attached file resources
 */
export async function convertChatToModelMessages(
    messages: ChatMessage[],
    options: ConversionOptions = {}
): Promise<ModelMessage[]> {
    const { excludeParts = [] } = options;

    return await convertToModelMessages(messages, {
        convertDataPart: (part) => {
            const dataType = part.type as DataPartType;
            const data = part.data as Record<string, unknown>;

            // Skip transformation if this part type is excluded
            // BUT for data-file, we MUST still transform to text because:
            // - AI SDK expects type: "file" for file parts
            // - Our custom type "data-file" won't be recognized
            // - Returning undefined leaves it as data-file which breaks parsing
            if (excludeParts.includes(dataType)) {
                // For data-file references, convert to text representation
                // This is used when the attached file is a reference (not a resource)
                if (dataType === 'data-file') {
                    return transformFileAsReference(data);
                }
                // Other excluded types use default handling
                return undefined;
            }

            switch (dataType) {
                case 'data-refinement-element':
                    return transformRefinementElement(data);

                case 'data-error-fix':
                    return transformErrorFix(data);

                case 'data-file-reference':
                    return transformFileReference(data);

                case 'data-folder-reference':
                    return transformFolderReference(data);

                case 'data-file':
                    return transformFile(data);

                case 'data-action-reference':
                    return transformActionReference(data);

                case 'data-asset-reference':
                    return transformAssetReference(data);

                default:
                    // Default: convert data to text
                    return {
                        type: 'text',
                        text: typeof data === 'string' ? data : JSON.stringify(data),
                    };
            }
        },
    });
}

// ============================================
// TRANSFORM FUNCTIONS (all in one place)
// ============================================

/**
 * Transform refinement-element data for visual element editing
 */
function transformRefinementElement(data: Record<string, unknown>) {
    const sections: string[] = [];

    // Header with clear intent
    sections.push('[VISUAL ELEMENT REFINEMENT REQUEST]');
    sections.push('');
    sections.push('The user has clicked on a specific UI element to modify it visually.');
    sections.push('');

    // Location info - critical for finding the element
    sections.push('TARGET ELEMENT LOCATION:');
    sections.push(`• File: ${data.file || 'Determine from source context'}`);
    if (data.line) sections.push(`• Line: ${data.line}`);
    if (data.column) sections.push(`• Column: ${data.column}`);
    if (data.componentName) sections.push(`• Element: <${data.componentName}>`);
    sections.push('');

    // Source context with clear marker explanation
    if (data.sourceContext) {
        sections.push('SOURCE CONTEXT WITH TARGET MARKER:');
        sections.push('The line marked with "^^^ TARGET" is the EXACT element to modify.');
        sections.push('Other lines are shown only for context - DO NOT modify them.');
        sections.push('');
        sections.push('```jsx');
        sections.push(data.sourceContext as string);
        sections.push('```');
        sections.push('');
    }

    // Concise, actionable rules
    sections.push('MODIFICATION RULES:');
    sections.push('1. Find the element at the specified line number marked with "^^^ TARGET"');
    sections.push('2. Apply ONLY the visual change requested by the user to that element');
    sections.push('3. Do NOT modify any other elements, even if they appear in the context above');
    sections.push('4. Do NOT add, remove, or refactor any other code');
    sections.push('');
    sections.push('This is a surgical, single-element edit. Modify nothing else.');

    return { type: 'text' as const, text: sections.join('\n') };
}

/**
 * Transform error-fix data for code error fixing
 */
function transformErrorFix(data: Record<string, unknown>) {
    return {
        type: 'text' as const,
        text: `[CODE ERROR FIXING REQUEST]
The user has provided an error message and stack trace. You MUST fix the error.

Error Message:
\`\`\`
${data.errorMessage}
\`\`\`

Error Stack:
\`\`\`
${data.errorStack}
\`\`\`

${data.navigationUrl ? `I was previewing the route: ${data.navigationUrl}` : ''}`
    };
}

/**
 * Transform file-reference data for file references
 */
function transformFileReference(data: Record<string, unknown>) {
    return {
        type: 'text' as const,
        text: `[FILE REFERENCE]
The user has provided a file reference to fulfill their request. You MUST consider this file either as a resource to modify or as a context for your task depending on what user has requested.

<file_path>${data.path}</file_path>
<file_name>${data.name}</file_name>
<file_content>
\`\`\`
${data.code}
\`\`\`
</file_content>`
    };
}

/**
 * Transform folder-reference data for folder references
 */
function transformFolderReference(data: Record<string, unknown>) {
    const files = (data.files || []) as Array<{ path: string; code: string }>;
    return {
        type: 'text' as const,
        text: `[FOLDER REFERENCE]
The user has provided a folder reference to fulfill their request. You MUST consider this folder's contents either as a resource to modify or as a context for your task depending on what user has requested.

${files.map(file => `
<file_path>${file.path}</file_path>
<file_content>
\`\`\`
${file.code}
\`\`\`
</file_content>`).join('\n')}`
    };
}

/**
 * Transform file data for attached resource files
 */
function transformFile(data: Record<string, unknown>) {
    return {
        type: 'text' as const,
        text: `[ATTACHED RESOURCE FILE]
The attached file is a resource that needs to be used to fulfill the user's request.

File URL: ${data.url}
${data.name ? `File Name: ${data.name}` : ''}
${data.contentType ? `Content Type: ${data.contentType}` : ''}`
    };
}

/**
 * Transform file data as a reference (not a resource)
 * Used when the file is attached for context but not as a primary resource
 */
function transformFileAsReference(data: Record<string, unknown>) {
    return {
        type: 'file' as const,
        // url: data.url as string,
        data: data.url as string,
        mediaType: data.contentType as string,
        name: data.name as string,
    };
}

/**
 * Transform action-reference data for custom action requests
 *
 * Handles frontend action selections (triggered by / in chat input)
 * Converts action metadata + user input into AI-readable context
 */
function transformActionReference(data: Record<string, unknown>) {
    const actionId = data.actionId as string;
    const actionName = data.actionName as string;
    const category = data.category as string;
    const promptTemplate = data.promptTemplate as string;
    const systemInstructions = data.systemInstructions as string | undefined;
    const userInput = data.userInput as string;
    const description = data.description as string | undefined

    // Replace {{userInput}} placeholder in promptTemplate with actual user input
    // Use global regex to handle multiple placeholders if present
    const processedPrompt = promptTemplate.replace(/\{\{userInput\}\}/g, userInput || '');

    // Format for the AI model with structured context
    let text = `[ACTION REQUEST: ${actionName}]

The user has selected the "${actionName}" action and provided the following context:

<action_request>
<action_id>${actionId}</action_id>
<action_name>${actionName}</action_name>
<action_category>${category}</action_category>
<action_description>${description || ""}</action_description>
<user_input>${userInput}</user_input>
<task_description>
${processedPrompt}
</task_description>
</action_request>`;

    // Add system instructions if present - these provide additional AI guidance
    if (systemInstructions) {
        text += `

<action_guidelines>
${systemInstructions}
</action_guidelines>`;
    }

    return { type: 'text' as const, text };
}

/**
 * Transform asset-reference data for project asset references
 *
 * Handles asset mentions (triggered by @/images/filename in chat input)
 * These are project assets uploaded by the user that should be used in generated code
 */
function transformAssetReference(data: Record<string, unknown>) {
    const path = data.path as string;           // Sandbox path: /images/filename.png
    const filename = data.filename as string;
    const url = data.url as string | null;      // Public URL (may be null)


    return {
        type: 'text' as const,
        text: `[PROJECT ASSET REFERENCE]

The user has referenced a project asset that should be used in the generated code.

<asset_reference>
<sandbox_path>${path}</sandbox_path>
<filename>${filename}</filename>
${url ? `<public_url>${url}</public_url>` : ''}
</asset_reference>

USAGE INSTRUCTIONS:

For Next.js projects:
- Import: import Image from 'next/image';
- Usage: <Image src="${path}" alt="${filename}" width={...} height={...} />
- The asset is in the public directory, path "${path}" works directly

For Expo/React Native projects:
- Usage: <Image source={require('./assets${path}')} style={{width: ..., height: ...}} />
- Or with URI: <Image source={{ uri: '${url || path}' }} style={{width: ..., height: ...}} />

IMPORTANT:
- The asset exists at the given sandbox_path. Do not verify, check, or create it - just use it directly.
- Follow the user's instructions to determine WHERE and HOW to use this asset`
    };
}

