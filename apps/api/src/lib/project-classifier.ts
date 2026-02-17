/**
 * Project Classifier
 *
 * LLM-based project classification for determining boilerplate type,
 * project name, and feature requirements.
 */

import { generateText, Output } from 'ai';
import { z } from 'zod';
import { sandboxInitModel } from '@/lib/models';
import { getProjectClassificationPrompt } from '@/prompts';

export interface ProjectClassification {
    boilerplate: 'web-ui-only' | 'web-full-stack' | 'mobile-ui-only' | 'mobile-full-stack';
    appName: string;
    needsAuth: boolean;
    needsDatabase: boolean;
}

/**
 * Classify project using LLM + logic derivation
 * LLM returns minimal output (appName, needsAuth, needsDatabase)
 * Boilerplate is derived from platform + flags
 */
export async function determineBoilerplate(
    platform: 'web' | 'mobile',
    userMessage?: string
): Promise<ProjectClassification> {
    if (!userMessage) {
        return {
            boilerplate: platform === 'web' ? 'web-ui-only' : 'mobile-ui-only',
            appName: 'untitled-project',
            needsAuth: false,
            needsDatabase: false,
        };
    }

    try {
        console.time('project-classification-llm');

        const result = await generateText({
            model: sandboxInitModel,
            output: Output.object({
                schema: z.object({
                    appName: z.string(),
                    needsAuth: z.boolean(),
                    needsDatabase: z.boolean(),
                }),
            }),
            system: getProjectClassificationPrompt(platform),
            prompt: userMessage,
            temperature: 0,
        });

        console.timeEnd('project-classification-llm');

        const { appName, needsAuth, needsDatabase } = result.output;

        // Derive boilerplate from platform + flags
        const needsBackend = needsAuth || needsDatabase;
        const boilerplate = platform === 'web'
            ? (needsBackend ? 'web-full-stack' : 'web-ui-only')
            : (needsBackend ? 'mobile-full-stack' : 'mobile-ui-only');

        const classification: ProjectClassification = {
            boilerplate,
            appName,
            needsAuth,
            needsDatabase: needsDatabase || needsAuth,
        };

        console.log('Classification result:', classification);
        return classification;
    } catch (error) {
        console.error('LLM classification failed, using fallback:', error);
        return {
            boilerplate: platform === 'web' ? 'web-ui-only' : 'mobile-ui-only',
            appName: 'untitled-project',
            needsDatabase: false,
            needsAuth: false,
        };
    }
}
