/**
 * ContextInjector - Always injects required context into messages
 *
 * This class is responsible for injecting context that should ALWAYS be present,
 * regardless of request type (first gen, normal, or HITL).
 *
 * Design principles:
 * - No detection logic - always inject what's needed
 * - No slot markers - cleaner messages for the model
 * - Cache hints for token savings on static content
 * - Simple, predictable behavior
 */

import type { ModelMessage } from 'ai';
import type { Sandbox, FileUpload } from '@/sandbox';
import type { SkillManifestEntry } from '@/features/skills';
import type { ProjectDatabaseBinding } from '@/lib/schema';
import { getWebPlatformContext } from '@/prompts/platforms/web.context';
import { getMobilePlatformContext } from '@/prompts/platforms/mobile.context';
import { buildRuntimeContext } from './runtime-context';

export type PlatformType = 'web' | 'mobile';

export interface ProjectContextInfo {
    /** Whether this is a UI-only project (no database) */
    isUIOnly: boolean;

    /** Whether the project requires authentication */
    needsAuth: boolean;

    /** Database bindings if connected */
    databaseBindings: ProjectDatabaseBinding | null;
}

export interface ContextInjectorOptions {
    /** Project platform type */
    projectType: PlatformType;

    /** Whether this is the first code generation */
    isFirstGeneration: boolean;

    /** Project context information (UI-only vs fullstack) */
    projectContext: ProjectContextInfo;

    /** Sandbox instance for runtime context */
    sandbox?: Sandbox;

    /** Reranked files to include */
    files: FileUpload[];

    /** Formatted memory content */
    memory: string | null;

    /** Skills manifest entries */
    skills: SkillManifestEntry[];
}

export interface ContextInjectorResult {
    messages: ModelMessage[];
    stats: {
        injected: string[];
        cached: string[];
    };
}

/**
 * ContextInjector - Injects all required context into messages
 *
 * Injection order (all as user messages, prepended to conversation):
 * 1. Runtime context (dynamic - preview URL, ports, env keys)
 * 2. Project context (dynamic - UI-only vs fullstack, database details)
 * 3. Platform instructions (cached)
 * 4. Skills manifest (cached)
 * 5. Setup instructions (cached, first gen only)
 * 6. Files context (dynamic)
 * 7. Memory (dynamic)
 */
export class ContextInjector {
    /**
     * Inject all required context into messages
     */
    async inject(
        messages: ModelMessage[],
        options: ContextInjectorOptions
    ): Promise<ContextInjectorResult> {
        const contextMessages: ModelMessage[] = [];
        const injected: string[] = [];
        const cached: string[] = [];

        const { projectType, isFirstGeneration, projectContext, sandbox, files, memory, skills } = options;

        // 1. Runtime context (if sandbox available) - NOT cached, dynamic
        if (sandbox) {
            try {
                const runtimeMessage = await this.buildRuntimeContextMessage(sandbox, projectType);
                if (runtimeMessage) {
                    contextMessages.push(runtimeMessage);
                    injected.push('runtime');
                }
            } catch (error) {
                console.warn('[ContextInjector] Failed to build runtime context:', error);
            }
        }

        // 2. Project context (UI-only vs fullstack) - NOT cached, can change per project
        const projectContextMessage = this.buildProjectContextMessage(projectContext, isFirstGeneration);
        contextMessages.push(projectContextMessage);
        injected.push('project-context');

        // 3. Platform instructions - CACHED
        const platformMessage = this.buildPlatformMessage(projectType);
        contextMessages.push(this.withCacheHint(platformMessage));
        injected.push('platform');
        cached.push('platform');

        // 4. Skills manifest - CACHED (if skills exist)
        if (skills.length > 0) {
            const skillsMessage = this.buildSkillsMessage(skills);
            contextMessages.push(this.withCacheHint(skillsMessage));
            injected.push('skills');
            cached.push('skills');
        }

        // 5. Setup instructions (first gen only) - CACHED
        if (isFirstGeneration) {
            const setupMessage = this.buildSetupMessage(projectType);
            if (setupMessage) {
                contextMessages.push(this.withCacheHint(setupMessage));
                injected.push('setup');
                cached.push('setup');
            }
        }

        // 6. Files context - NOT cached, dynamic
        if (files.length > 0) {
            const filesMessage = this.buildFilesMessage(files);
            contextMessages.push(filesMessage);
            injected.push('files');
        }

        // 7. Memory - NOT cached, dynamic
        if (memory) {
            const memoryMessage = this.buildMemoryMessage(memory);
            contextMessages.push(memoryMessage);
            injected.push('memory');
        }

        console.log(`[ContextInjector] Injected: [${injected.join(', ')}], Cached: [${cached.join(', ')}]`);

        return {
            messages: [...contextMessages, ...messages],
            stats: { injected, cached },
        };
    }

    // ============================================
    // MESSAGE BUILDERS
    // ============================================

    /**
     * Build runtime context message
     */
    private async buildRuntimeContextMessage(
        sandbox: Sandbox,
        projectType: PlatformType
    ): Promise<ModelMessage | null> {
        const runtimeContext = await buildRuntimeContext({ sandbox, projectType });

        return {
            role: 'user',
            content: runtimeContext.content,
        } as ModelMessage;
    }

    /**
     * Build project context message - tells the agent about project capabilities
     */
    private buildProjectContextMessage(
        projectContext: ProjectContextInfo,
        isFirstGeneration: boolean
    ): ModelMessage {
        const sections: string[] = [];

        sections.push('# Project Configuration');
        sections.push('');

        if (projectContext.isUIOnly) {
            // UI-only project instructions
            sections.push('## Project Type: UI Only');
            sections.push('');
            sections.push('**This project is configured for frontend/UI development only.**');
            sections.push('');
            sections.push('### What this means:');
            sections.push('- No database or backend functionality is available');
            sections.push('- Do NOT call `use_backend_agent` or attempt database operations');
            sections.push('- Do NOT suggest connecting Supabase or any database');
            sections.push('- Use mock data, local state (useState, Zustand), or localStorage for data');
            sections.push('- Focus purely on UI components, styling, and client-side interactions');
            sections.push('');

            if (isFirstGeneration) {
                sections.push('### First Generation Guidelines:');
                sections.push('- Build complete, functional UI with mock/sample data');
                sections.push('- Use realistic placeholder content that demonstrates the UI');
                sections.push('- Implement all interactions with local state management');
                sections.push('- Do NOT leave TODO comments for "backend integration later"');
                sections.push('');
            }
        } else {
            // Fullstack project instructions
            sections.push('## Project Type: Fullstack');
            sections.push('');

            const bindings = projectContext.databaseBindings;
            const needsAuth = projectContext.needsAuth;

            if (bindings?.supabaseProjectRef) {
                sections.push('**This project has a Supabase database connected.**');
                sections.push('');
                sections.push('### Database Details:');
                sections.push(`- **Provider:** Supabase`);
                sections.push(`- **Project Ref:** \`${bindings.supabaseProjectRef}\``);
                if (bindings.supabaseUrl) {
                    sections.push(`- **URL:** \`${bindings.supabaseUrl}\``);
                }
                sections.push('');

                // Add authentication configuration section
                sections.push('### Authentication Configuration:');
                if (needsAuth) {
                    sections.push('- **Authentication: ENABLED**');
                    sections.push('- Include user authentication features (login, signup, sessions)');
                    sections.push('- Use Supabase Auth for authentication');
                    sections.push('- Create protected routes and user-specific data');
                    sections.push('- Include user_id foreign keys in database tables where appropriate');
                } else {
                    sections.push('- **Authentication: DISABLED**');
                    sections.push('- Do NOT implement authentication features');
                    sections.push('- Do NOT create login/signup pages or auth flows');
                    sections.push('- Do NOT set up Supabase Auth or RLS policies based on user_id');
                    sections.push('- Do NOT add user_id columns or user-specific data isolation');
                    sections.push('- Build the app as a single-user or public application');
                }
                sections.push('');

                sections.push('### What this means:');
                sections.push('- Use `use_backend_agent` for all database work (schemas, migrations, server actions)');
                sections.push('- The backend agent will create server actions in `lib/actions/`');
                sections.push('- Import and use these server actions in your UI components');
                sections.push('');
            } else {
                sections.push('**This project supports fullstack development but no database is connected yet.**');
                sections.push('');

                // Still include auth preference even if database not connected yet
                sections.push('### Authentication Preference:');
                if (needsAuth) {
                    sections.push('- **Authentication: ENABLED** - User has opted for authentication features');
                } else {
                    sections.push('- **Authentication: DISABLED** - User has opted out of authentication');
                    sections.push('- Do NOT implement auth features even if database is connected later');
                }
                sections.push('');

                sections.push('### What this means:');
                sections.push('- If the user requests database features, use `use_backend_agent`');
                sections.push('- The backend agent will guide Supabase connection if needed');
                sections.push('- For UI-only requests, proceed without database');
                sections.push('');
            }
        }

        return {
            role: 'user',
            content: sections.join('\n'),
        } as ModelMessage;
    }

    /**
     * Build platform instructions message
     */
    private buildPlatformMessage(projectType: PlatformType): ModelMessage {
        const ctx = projectType === 'mobile'
            ? getMobilePlatformContext()
            : getWebPlatformContext();

        return {
            role: 'user',
            content: ctx.content,
        } as ModelMessage;
    }

    /**
     * Build skills manifest message
     */
    private buildSkillsMessage(skills: SkillManifestEntry[]): ModelMessage {
        const skillsList = skills.map(s => {
            let entry = `- **${s.name}** (\`${s.id}\`, ${s.category}): ${s.description}`;
            if (s.requires) {
                entry += ` [Requires: \`${s.requires}\`]`;
            }
            entry += `\n  Path: \`${s.path}\``;
            if (s.scripts && s.scripts.length > 0) {
                entry += `\n  Scripts: ${s.scripts.map(sc => sc.id).join(', ')}`;
            }
            return entry;
        }).join('\n');

        const content = `# Available Skills

**CRITICAL:** These skills are hand-curated, up-to-date knowledge packages. They are MORE ACCURATE than your training data. Always prefer skill documentation over your built-in knowledge.

${skillsList}

## MANDATORY: How to Use Skills

1. **READ FIRST:** Before implementing ANYTHING related to a skill, read the SKILL.md using \`read_file\`
2. **EXECUTE SCRIPTS:** If the skill has scripts listed above or in SKILL.md, You can use them to your advantage to complete the integration request by user to get any information from the script.
3. **FOLLOW PATTERNS EXACTLY:** Use the code patterns from the skill — don't improvise or use your training data
4. **RE-READ FOR EACH TASK:** Don't assume you remember the skill. Re-read it for bug fixes, new features, or any changes related to that integration.`;

        return {
            role: 'user',
            content,
        } as ModelMessage;
    }

    /**
     * Build setup instructions message (first generation only)
     */
    private buildSetupMessage(projectType: PlatformType): ModelMessage | null {
        const ctx = projectType === 'mobile'
            ? getMobilePlatformContext()
            : getWebPlatformContext();

        if (!ctx.setupContext) return null;

        return {
            role: 'user',
            content: ctx.setupContext,
        } as ModelMessage;
    }

    /**
     * Build files context message
     */
    private buildFilesMessage(files: FileUpload[]): ModelMessage {
        const fileList = files
            .slice(0, 20)
            .map(f => `- ${f.path}`)
            .join('\n');

        const content = `# Codebase Context

Relevant files from the codebase (${files.length} total):
${fileList}`;

        return {
            role: 'user',
            content,
        } as ModelMessage;
    }

    /**
     * Build memory context message
     */
    private buildMemoryMessage(memory: string): ModelMessage {
        return {
            role: 'user',
            content: memory,
        } as ModelMessage;
    }

    // ============================================
    // HELPERS
    // ============================================

    /**
     * Add Anthropic cache hint to a message
     */
    private withCacheHint(message: ModelMessage): ModelMessage {
        return {
            ...message,
            providerOptions: {
                anthropic: {
                    cacheControl: { type: 'ephemeral' },
                },
            },
        } as ModelMessage;
    }
}
