import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';
import { sanitizeCode } from '@/lib/utils';

export const createMultipleFiles = tool({
    description: `Create multiple new source files by directly writing provided code.

This tool does not generate code. It writes the supplied code to the given file_paths under the project's directory, then validates the project for runtime/type errors. File paths must be relative to the next.js project root directory.`,
    inputSchema: z.object({
        file_paths: z.array(z.string()).describe('Relative paths (from the project root) where the files should be created. Maximum 5 files can be created.'),
        codes: z.array(z.string()).describe('The complete source code to write to the new files.'),
    }),
    inputExamples: [
        {
            input: {
                file_paths: ['app/page.tsx', 'app/page.tsx'],
                codes: ['export default function Page() { \nreturn <div>Hello World</div> }', 'export default function Page() { \nreturn <div>Hello World</div> }'],
            }
        },
        {
            input: {
                file_paths: ['lib/utils.ts'],
                codes: ["export function generateUUID() { \nreturn 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { \nconst r = (Math.random() * 16) | 0; \nconst v = c === 'x' ? r : (r & 0x3) | 0x8; \nreturn v.toString(16); }); }"],
            }
        },
        {
            input: {
                file_paths: ['lib/utils.ts', 'types/index.ts', 'components/greetings.tsx', 'components/hello.tsx', 'app/hello.tsx'],
                codes: [
                    "export function generateUUID() { \nreturn 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { \nconst r = (Math.random() * 16) | 0; \nconst v = c === 'x' ? r : (r & 0x3) | 0x8; \nreturn v.toString(16); }); }",
                    "export type Json =\n  | string\n  | number\n  | boolean\n  | null\n  | { [key: string]: Json | undefined }\n  | Json[]",
                    "import { create } from 'zustand';\n\ninterface UtilsStore {\n  generateUUID: () => string;\n}\n\nexport const useUtilsStore = create<UtilsStore>((set) => ({\n  generateUUID: () => generateUUID(),\n}));",
                    "export default function Greetings() { \nreturn <div>Greetings</div> }",
                    "export default function Hello() { \nreturn <div>Hello</div> }",
                    "export default function HelloApp() { \nreturn <div>Hello App</div> }",
                ],
            }
        }
    ],
    execute: async ({ file_paths, codes }, { experimental_context: context }) => {
        const { sandbox, fileChangesTracker } = context as AgentContext;

        try {
            for (let index = 0; index < file_paths.length; index++) {
                const file_path = file_paths[index];
                const code = codes[index];
                if (file_path && code) {
                    await sandbox.uploadFile(file_path, sanitizeCode(code));
                    fileChangesTracker.set(file_path, { code, action: 'create' });
                    console.log('Created file => ', file_path);
                }
            }
            return { success: true, message: "Files created successfully" };
        } catch (error) {
            console.log('Failed to create files => ', file_paths, error);
            return { success: false, message: error instanceof Error ? error.message : "Failed to create files" };
        }
    },
});
