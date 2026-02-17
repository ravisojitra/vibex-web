/**
 * Project Routes
 * Project CRUD and management
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { requireAuth, errorHandler, validateBody } from "@/middleware";
import {
    createProjectSchema,
    updateProjectSchema,
    extractDesignSystemSchema,
    saveEnvironmentVariablesSchema,
} from "./project.schemas";
import {
    getProjectByIdAction,
    getProjectsByUserIdAction,
    updateProjectAction,
    deleteProjectAction,
} from "./project.actions";
import type { ChatMessage, Platform, VisibilityType } from "@/features/chat/chat.types";
import { projects, designSystems, userDesignSystems } from "@/lib/schema";
import { db } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { getMessagesByProjectIdAction } from "@/features/chat";
import { APIError } from "@/lib/errors";
import { getOrRecreateSandbox } from "@/sandbox";
import { updateEnvVariables } from "@/lib/agent-utils";
import { initializeProjectSandbox } from "@/lib/sandbox-initializer";
import { determineBoilerplate } from "@/lib/project-classifier";
import { getTextFromMessage } from "@/lib/utils";
import { ProjectDatabaseBindingService } from "@/features/supabase/services/binding.service";
import { isBillingEnabled, TokenService } from "../billing";
import { MIN_TOKENS_REQUIRED } from "../billing/services/token.service";
import { RelaceService } from "../relace";

const projectRouter = new Hono();

// Error handler for project router
projectRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes
projectRouter.use("*", requireAuth);

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /projects
 * Create a new project
 */
async function createProject(ctx: Context) {
    const user = ctx.get("user");
    const data = ctx.get("validatedData");

    const {
        id,
        selectedVisibilityType,
        selectedPlatform,
        message
    }: {
        id: string;
        selectedVisibilityType: VisibilityType;
        selectedPlatform: Platform;
        message: ChatMessage;
    } = data;

    // Check if user has sufficient tokens before processing (skip in open-source mode)
    if (isBillingEnabled()) {
        const hasSufficientTokens = await TokenService.hasSufficientTokens(user.id, MIN_TOKENS_REQUIRED);
        if (!hasSufficientTokens) {
            const currentBalance = await TokenService.getBalance(user.id);
            throw new APIError("payment_required:api", `Insufficient tokens. You have ${currentBalance.toLocaleString()} tokens, but need at least ${MIN_TOKENS_REQUIRED.toLocaleString()} to continue.`);
        }
    }
    try {

        // =============================================
        // STEP 1: Classify project from initial message
        // =============================================
        const classification = await determineBoilerplate(selectedPlatform, getTextFromMessage(message));
        const { boilerplate, appName } = classification;

        // =============================================
        // STEP 2: Create project record in database
        // =============================================
        await db
            .insert(projects)
            .values({
                id,
                userId: user.id,
                name: appName || 'Untitled',
                visibility: selectedVisibilityType,
                projectType: selectedPlatform || "web",
                boilerplate: boilerplate,
                gitBranch: "main",
                metadata: classification,
            })
            .returning();

        return ctx.json(
            {
                success: true,
                message: "Project created successfully",
                projectId: id,
                data: {
                    name: appName || 'Untitled',
                    boilerplate: boilerplate,
                    needsAuth: classification?.needsAuth ?? false,
                }
            },
            201
        );
    } catch (error: any) {
        throw new APIError("bad_request:api", error?.cause || error.message || `Failed to create project. Please try again.`);
    }
}

/**
 * POST /projects/initialize/:projectId
 * Initialize project sandbox
 */
async function initializeProject(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;
    const { needsAuth, needsDatabase } = await ctx.req.json();
    console.log({ needsAuth, needsDatabase })

    const [project, binding] = await Promise.all([
        getProjectByIdAction(projectId),
        ProjectDatabaseBindingService.getProjectBindings(projectId),
    ]);

    const boilerplate = needsDatabase
        ? (project.projectType === "mobile" ? "mobile-full-stack" : "web-full-stack")
        : (project.projectType === "mobile" ? "mobile-ui-only" : "web-ui-only")

    // Create sandbox
    const result = await initializeProjectSandbox({
        projectId: projectId,
        userId: user.id,
        projectData: {
            ...project,
            binding: binding!,
            metadata: {
                ...project.metadata,
                needsAuth,
                needsDatabase
            }
        },
        boilerplate: boilerplate
    });

    return ctx.json({
        success: result.success,
    });
}

/**
 * GET /projects
 * Get all projects for authenticated user
 */
async function getAllProjects(ctx: Context) {
    const user = ctx.get("user");
    const { limit, startingAfter, ending_before } = ctx.req.query();

    if (startingAfter && ending_before) {
        throw new APIError("bad_request:api", "Only one of starting_after or ending_before can be provided.");
    }

    const result = await getProjectsByUserIdAction({
        userId: user.id,
        limit: Number(limit) || 10,
        startingAfter: startingAfter || null,
        endingBefore: ending_before || null,
    });

    return ctx.json({
        success: true,
        data: { projects: result.projects, hasMore: result.hasMore },
    });
}

/**
 * GET /projects/:id
 * Get a single project by ID
 */
async function getProject(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    const [project, binding] = await Promise.all([
        getProjectByIdAction(id),
        ProjectDatabaseBindingService.getProjectBindings(id)
    ]);

    return ctx.json({
        success: true,
        data: { ...project, binding },
    });
}

/**
 * PATCH /projects/:id
 * Update a project
 */
async function updateProject(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;
    const data = ctx.get("validatedData");

    const project = await updateProjectAction(id, user.id, data);

    return ctx.json({
        success: true,
        data: project,
    });
}

/**
 * DELETE /projects/:id
 * Delete a project
 */
async function deleteProject(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    try {
        const project = await getProjectByIdAction(id);

        if (project.userId !== user.id) {
            throw new APIError("forbidden:project", "You are not allowed to delete this project. Access denied.");
        }

        if (project.sandboxId) {
            const sandbox = await getOrRecreateSandbox(project);
            try {
                await sandbox.delete();
            } catch (sandboxError) {
                console.error("Failed to delete sandbox:", sandboxError);
            }
        }
        if (project.relaceRepoId) {
            await RelaceService.deleteRepo(project.relaceRepoId);
        }
        await deleteProjectAction(id, user.id);

        return ctx.json({
            success: true,
            message: "Project deleted successfully",
        });
    } catch (error: any) {
        console.error("Failed to delete project:", error);

        if (error instanceof APIError) {
            return ctx.json(
                {
                    success: false,
                    error: error.message,
                },
                error.message.includes("not_found") ? 404 : 400
            );
        }

        return ctx.json(
            {
                success: false,
                error: "Failed to delete project. Please try again.",
            },
            500
        );
    }
}

/**
 * DELETE /projects/all
 * Delete all projects for a user
 */
async function deleteAllProjects(ctx: Context) {
    const user = ctx.get("user");

    const userProjects = await getProjectsByUserIdAction({ userId: user.id, limit: null, startingAfter: null, endingBefore: null });

    if (userProjects?.projects?.length === 0) {
        throw new APIError("not_found:project", "No projects found for this user");
    }

    let deletedCount = 0;
    for (const project of userProjects.projects) {
        if (project.sandboxId) {
            const sandbox = await getOrRecreateSandbox(project);
            try {
                await sandbox.delete();
            } catch (sandboxError) {
                console.error("Failed to delete sandbox:", sandboxError);
            }
        }
        if (project.relaceRepoId) {
            await RelaceService.deleteRepo(project.relaceRepoId);
        }
        await deleteProjectAction(project.id, user.id);
        console.log(`Deleted project => ${deletedCount}/${userProjects.projects.length}`);
        deletedCount++;
    }

    return ctx.json({
        success: true,
        data: { deletedCount }
    });
}

/**
 * GET /projects/:projectId/messages
 * Get messages for a project
 */
async function getProjectMessages(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;

    const messages = await getMessagesByProjectIdAction(projectId);

    return ctx.json({
        success: true,
        data: messages,
    });
}

/**
 * GET /projects/:id/preview
 * Get the latest preview URL for the project
 */
async function getProjectPreview(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    try {
        const project = await getProjectByIdAction(id);

        if (!project.sandboxId) {
            return ctx.json(
                {
                    success: false,
                    error: "No sandbox found for this project",
                },
                404
            );
        }

        // Use the unified utility function that handles get or recreate automatically
        const sandbox = await getOrRecreateSandbox(project);

        // Get the appropriate preview URL from the sandbox (each sandbox type knows its own port)
        const previewUrl = await sandbox.getPreviewUrl();

        const sandboxInfo = {
            sandboxId: sandbox.sandboxId,
            sandboxUrl: previewUrl,
            workspace: sandbox.workspace,
            rootDir: sandbox.rootDir
        };

        // Update preview URL in database if it changed
        if (sandboxInfo.sandboxUrl !== project.previewUrl) {
            await db
                .update(projects)
                .set({ previewUrl: sandboxInfo.sandboxUrl })
                .where(eq(projects.id, id));
        }

        return ctx.json({
            success: true,
            data: {
                previewUrl: sandboxInfo.sandboxUrl,
                sandboxId: project.sandboxId,
            },
        });
    } catch (error: any) {
        console.error("Failed to get project preview:", error);

        if (error instanceof APIError) {
            return ctx.json(
                {
                    success: false,
                    error: error.message,
                },
                error.message.includes("not_found") ? 404 : 400
            );
        }

        return ctx.json(
            {
                success: false,
                error: "Failed to get project preview",
            },
            500
        );
    }
}

/**
 * POST /projects/:projectId/extract-design-system
 * Extract design system from URL and associate with project
 */
async function extractDesignSystem(ctx: Context) {
    const user = ctx.get("user");
    const data = ctx.get("validatedData");
    const { url } = data;
    const projectId = ctx.req.param("projectId") as string;

    try {
        // Verify project exists and belongs to user
        const project = await getProjectByIdAction(projectId);

        if (project.userId !== user.id) {
            throw new APIError("forbidden:project", "You are not allowed to access this project.");
        }

        // Call external API to extract design system
        const response = await fetch("https://design-system-finder.agenticstudio.workers.dev/extract-design-system", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ url }),
        });

        if (!response.ok) {
            throw new APIError("bad_request:api", `Failed to extract design system: ${response.statusText}`);
        }

        const designSystemData = await response.json();

        // Ensure we have the design system content
        if (!designSystemData) {
            throw new APIError("bad_request:api", "Empty response from design system API");
        }

        // Convert design system data to string if it's an object
        const designSystemString = typeof designSystemData === 'string'
            ? designSystemData
            : JSON.stringify(designSystemData);

        // Prepare metadata - use the object if it's an object, otherwise empty object
        const metadata = typeof designSystemData === 'object' && !Array.isArray(designSystemData)
            ? designSystemData
            : {};

        // Store in design_systems table
        const [designSystem] = await db
            .insert(designSystems)
            .values({
                designSystem: designSystemString,
                websiteUrl: url,
                isInternal: false,
                metadata: metadata,
                createdAt: sql`CURRENT_TIMESTAMP`,
                updatedAt: sql`CURRENT_TIMESTAMP`,
            })
            .returning();

        if (!designSystem) {
            throw new APIError("bad_request:api", "Failed to save design system");
        }

        // Insert into user_design_systems table
        await db
            .insert(userDesignSystems)
            .values({
                userId: user.id,
                designSystemId: designSystem.id,
                createdAt: sql`CURRENT_TIMESTAMP`,
                updatedAt: sql`CURRENT_TIMESTAMP`,
            });

        // Update projects table with designSystemId
        await db
            .update(projects)
            .set({
                designSystemId: designSystem.id,
                updatedAt: sql`CURRENT_TIMESTAMP`,
            })
            .where(eq(projects.id, projectId));

        return ctx.json({
            success: true,
            data: {
                designSystemId: designSystem.id,
                message: "Design system extracted and associated with project successfully",
            },
        });
    } catch (error: any) {
        console.error("Failed to extract design system:", error);

        if (error instanceof APIError) {
            return ctx.json(
                {
                    success: false,
                    error: error.message,
                },
                error.message.includes("forbidden") ? 403 :
                    error.message.includes("not_found") ? 404 : 400
            );
        }

        return ctx.json(
            {
                success: false,
                error: "Failed to extract design system. Please try again.",
            },
            500
        );
    }
}

/**
 * POST /projects/:projectId/environment-variables
 * Save environment variables for a project
 */
async function saveProjectEnvironmentVariables(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;
    const { environmentVariables } = ctx.get("validatedData");

    const project = await getProjectByIdAction(projectId);

    if (!project.sandboxId) {
        throw new APIError("bad_request:api", "Project does not have a sandbox.");
    }

    const sandbox = await getOrRecreateSandbox(project);

    // Update .env in sandbox
    await updateEnvVariables(project, sandbox, environmentVariables);

    return ctx.json({
        success: true,
        message: "Environment variables saved successfully",
    });
}

/**
 * POST /projects/:id/preview/restart-app
 * Restart the application in the sandbox (used when preview returns 502)
 */
async function restartProjectApp(ctx: Context) {
    const user = ctx.get("user");
    const id = ctx.req.param("id") as string;

    try {
        const project = await getProjectByIdAction(id);

        if (!project.sandboxId) {
            return ctx.json(
                {
                    success: false,
                    error: "No sandbox found for this project",
                },
                404
            );
        }
        const sandbox = await getOrRecreateSandbox(project);

        // Restart the application
        await sandbox.startApplication(true);

        return ctx.json({
            success: true,
            message: "Application restart initiated",
        });
    } catch (error: any) {
        console.error("Failed to restart project app:", error);

        if (error instanceof APIError) {
            return ctx.json(
                {
                    success: false,
                    error: error.message,
                },
                error.message.includes("not_found") ? 404 : 400
            );
        }

        return ctx.json(
            {
                success: false,
                error: "Failed to restart application",
            },
            500
        );
    }
}

// ============================================================================
// Route Registration
// ============================================================================

// List routes (must come before /:id to avoid conflicts)
projectRouter.get("/", getAllProjects);
projectRouter.post("/", validateBody(createProjectSchema), createProject);

// Special routes (must come before /:id)
projectRouter.delete("/all", deleteAllProjects);
projectRouter.post("/initialize/:projectId", initializeProject);

// Individual project routes
projectRouter.get("/:id", getProject);
projectRouter.patch("/:id", validateBody(updateProjectSchema), updateProject);
projectRouter.delete("/:id", deleteProject);

// Project sub-resources
projectRouter.get("/:projectId/messages", getProjectMessages);
projectRouter.get("/:id/preview", getProjectPreview);
projectRouter.post("/:id/preview/restart-app", restartProjectApp);
projectRouter.post("/:projectId/extract-design-system", validateBody(extractDesignSystemSchema), extractDesignSystem);
projectRouter.post("/:projectId/environment-variables", validateBody(saveEnvironmentVariablesSchema), saveProjectEnvironmentVariables);

export { projectRouter };
