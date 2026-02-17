/**
 * Sandbox Initializer
 *
 * Initializes sandbox and related services for project setup.
 * Uses background task tracking for non-blocking parallel operations.
 */

import { getOrRecreateSandbox, Sandbox, SandboxFactory } from '@/sandbox';
import { updateProjectAction } from '@/features/project';
import { RelaceService } from '@/features/relace';
import type { Project, ProjectDatabaseBinding } from '@/lib/schema';
import { updateEnvVariables } from './agent-utils';
import { BASE_FILES, BOILERPLATE_FILES } from '@/constant/boilerplate-files';
import { SupabaseConnectionService } from '@/features/supabase/services/token.service';
import { SupabaseManagementService } from '@/features/supabase/services/management.service';
import { SkillsService } from '@/features/skills';

export interface SandboxInitConfig {
    projectId: string;
    userId: string;
    projectData: Project & { binding: ProjectDatabaseBinding };
    boilerplate: string;
}

export interface SandboxInitResult {
    success: boolean;
    error?: string;
}

type SandboxInstance = Awaited<ReturnType<typeof SandboxFactory.getInstance>>;

/**
 * Initialize a project sandbox with all required setup.
 *
 * Phases:
 * 1. Create sandbox (blocking - must complete before returning)
 * 2. Parallel setup (non-blocking - runs in background via waitUntil)
 * 3. Update project record (blocking - must complete before returning)
 */
export async function initializeProjectSandbox(
    config: SandboxInitConfig
): Promise<SandboxInitResult> {
    const { projectId, userId, projectData, boilerplate } = config;

    try {
        // PHASE 1: Create sandbox (blocking)
        const [sandbox, relaceInfo] = await Promise.all([
            Sandbox.getInstance({ projectData, isCreateNew: true }),
            RelaceService.createRepo()
        ])
        const { repoId, cloneUrl } = relaceInfo

        // PHASE 2: Parallel background setup (fire-and-forget)
        runParallelSetup(sandbox, projectId, userId, projectData, boilerplate, cloneUrl)
            .catch(error => console.error('Background setup failed:', error));

        // PHASE 3: Update project record (blocking)
        await updateProjectAction(projectId, userId, {
            sandboxId: sandbox.sandboxId,
            previewUrl: sandbox.sandboxUrl,
            boilerplate: boilerplate,
            metadata: projectData.metadata,
            relaceRepoId: repoId
        });

        return { success: true };
    } catch (error) {
        console.error('Sandbox initialization failed:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error during sandbox initialization',
        };
    }
}

/**
 * Run all parallel setup tasks and track their results.
 *
 * Setup is structured in phases due to dependencies:
 * 1. Files setup (boilerplate, skills) - can run in parallel
 * 2. Git init - must complete before adding remote
 * 3. Relace setup - add remote and push initial commit
 * 4. Start app and database setup - can run in parallel
 */
async function runParallelSetup(
    sandbox: SandboxInstance,
    projectId: string,
    userId: string,
    projectData: Project & { binding: ProjectDatabaseBinding },
    boilerplate: string,
    cloneUrl: string
): Promise<void> {
    const taskNames = [
        'setupBoilerplateFiles',
        'gitInit',
        'startApplication',
        'setupDatabaseFiles',
        'addFilesToBackup',
        'syncSkills',
    ];

    const results = await Promise.allSettled([
        setupBoilerplateFiles(sandbox, boilerplate, projectData),
        setupDatabaseFiles(userId, projectId, sandbox, boilerplate, projectData),
        SkillsService.syncToSandbox(sandbox),
        sandbox.gitInit(),
        sandbox.startApplication()
    ]);

    // Initialize Relace repo and push
    console.log('[SandboxInit] Setting up Relace...');
    await initializeRelaceRepo(sandbox, cloneUrl);

    // Log results for each task
    const failures: string[] = [];
    results.forEach((result, index) => {
        const taskName = taskNames[index];
        if (result.status === 'rejected') {
            failures.push(`${taskName}: ${result.reason}`);
            console.error(`Setup task '${taskName}' failed:`, result.reason);
        }
    });

    if (failures.length === 0) {
        console.log('All sandbox setup tasks completed successfully');
    } else {
        console.warn(`Sandbox setup completed with ${failures.length} failure(s)`);
    }
}

/**
 * Initialize Relace repository and set it as origin remote.
 * Creates repo, adds remote to sandbox, and pushes initial commit.
 */
async function initializeRelaceRepo(
    sandbox: SandboxInstance,
    cloneUrl: string
) {
    // Add Relace as origin remote
    await sandbox.gitAddRemote(cloneUrl, true)

    // Push initial commit to Relace
    await sandbox.gitPushRelace();
    console.log('[SandboxInit] Initial commit pushed to Relace');
}

/**
 * Setup database-related files and environment variables for full-stack projects.
 */
async function setupDatabaseFiles(
    userId: string,
    projectId: string,
    sandbox: SandboxInstance,
    boilerplate: string,
    projectData: Project & { binding: ProjectDatabaseBinding }
): Promise<void> {
    if (!['web-full-stack', 'mobile-full-stack'].includes(boilerplate)) {
        return;
    }

    const { supabaseUrl, publishableKey } = projectData.binding;

    const env: Record<string, string> = projectData.projectType === 'web'
        ? {
            'NEXT_PUBLIC_SUPABASE_URL': supabaseUrl ?? '',
            'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY': publishableKey ?? '',
            'NEXT_PUBLIC_SITE_URL': sandbox.sandboxUrl ?? '',
        }
        : {
            'EXPO_PUBLIC_SUPABASE_URL': supabaseUrl ?? '',
            'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY': publishableKey ?? '',
        };

    const accessToken = await SupabaseConnectionService.getValidAccessTokenForProject(
        userId,
        projectData.binding
    );

    await Promise.all([
        projectData.binding.supabaseProjectRef
            ? setupSupabaseInit(projectData.binding.supabaseProjectRef, accessToken)
            : Promise.resolve(),
        updateEnvVariables(projectData, sandbox, env),
    ]);

    console.log('Supabase and environment variables setup complete');
}

/**
 * Configure Supabase auth settings.
 */
async function setupSupabaseInit(
    supabaseProjectRef: string,
    accessToken: string
): Promise<void> {
    await SupabaseManagementService.setupAuthConfig(accessToken, supabaseProjectRef);
}

/**
 * Upload boilerplate files to sandbox based on project type.
 */
async function setupBoilerplateFiles(
    sandbox: SandboxInstance,
    boilerplate: string,
    projectData: Project
): Promise<void> {
    const fileUploadPromises: Promise<boolean>[] = [];

    // Load essential files for visual inspector, error boundary, router watchers
    const baseFiles = BASE_FILES[projectData.projectType];

    for (const file of baseFiles) {
        if (file) {
            fileUploadPromises.push(sandbox.uploadFile(file.path, file.code));
        }
    }

    // Add database-specific boilerplate files for full-stack projects
    if (boilerplate === 'web-full-stack' || boilerplate === 'mobile-full-stack') {
        const files = BOILERPLATE_FILES.database[boilerplate];
        for (const file of files) {
            if (file) {
                fileUploadPromises.push(sandbox.uploadFile(file.path, file.code));
            }
        }
    }

    await Promise.all(fileUploadPromises);
    console.log(`Boilerplate files uploaded: ${fileUploadPromises.length} files`);
}
