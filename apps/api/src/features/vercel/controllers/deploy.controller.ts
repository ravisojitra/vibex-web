import type { Context } from "hono";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { checkProjectAccess, getProjectByIdAction } from "@/features/project/project.actions";
import { VercelTokenService } from "../services/token.service";
import { VercelDeploymentService } from "../services/vercel.service";

/**
 * GET /api/vercel/deployment/:projectId
 * Get deployment status for a project
 */
export async function getDeploymentStatus(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    if (!projectId) {
        return ctx.json({ success: false, error: "Project ID is required" }, 400);
    }

    const project = await getProjectByIdAction(projectId);

    const metadata = project.metadata as Record<string, any> | null;
    const deploymentId = metadata?.vercelDeploymentId;

    if (!deploymentId) {
        return ctx.json({
            success: true,
            data: {
                hasDeployment: !!project.deploymentUrl,
                deploymentUrl: project.deploymentUrl,
                lastDeployedAt: project.lastDeployedAt,
                status: metadata?.deploymentStatus || "none",
            },
        });
    }

    // Try to get current status from Vercel
    const token = await VercelTokenService.getToken(user.id);

    if (!token) {
        return ctx.json({
            success: true,
            data: {
                hasDeployment: true,
                deploymentUrl: project.deploymentUrl,
                lastDeployedAt: project.lastDeployedAt,
                status: metadata?.deploymentStatus || "unknown",
            },
        });
    }

    try {
        const status = await VercelDeploymentService.getDeploymentStatus(token, deploymentId);

        return ctx.json({
            success: true,
            data: {
                hasDeployment: true,
                deploymentId,
                deploymentUrl: project.deploymentUrl,
                lastDeployedAt: project.lastDeployedAt,
                status: status.readyState,
            },
        });
    } catch (error) {
        // If we can't get status from Vercel, return cached status
        return ctx.json({
            success: true,
            data: {
                hasDeployment: true,
                deploymentId,
                deploymentUrl: project.deploymentUrl,
                lastDeployedAt: project.lastDeployedAt,
                status: metadata?.deploymentStatus || "unknown",
            },
        });
    }
}

/**
 * Helper to format SSE event
 */
function formatSSEEvent(type: string, data: any): string {
    return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * POST /api/vercel/deploy-stream/:projectId
 * Deploy a project to Vercel with SSE log streaming
 */
export async function deployProjectStream(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    if (!projectId) {
        return ctx.json({ success: false, error: "Project ID is required" }, 400);
    }

    // Get and validate project ownership
    const project = await getProjectByIdAction(projectId);
    await checkProjectAccess(project, user?.id, user?.role, "write");

    if (project.userId !== user.id) {
        return ctx.json({
            success: false,
            error: "forbidden",
            message: "You can only deploy your own projects",
        }, 403);
    }

    // Get valid Vercel token
    let token: string;
    try {
        token = await VercelTokenService.getValidToken(user.id);
    } catch (error: any) {
        if (error.message === "VERCEL_TOKEN_REQUIRED") {
            return ctx.json({
                success: false,
                error: "vercel_token_required",
                message: "Please provide your Vercel Personal Access Token to deploy",
            }, 401);
        }
        if (error.message === "VERCEL_TOKEN_INVALID") {
            return ctx.json({
                success: false,
                error: "vercel_token_invalid",
                message: "Your Vercel token is invalid or expired. Please provide a new token.",
            }, 401);
        }
        throw error;
    }

    // Update project status to deploying
    await db
        .update(projects)
        .set({
            metadata: { ...((project.metadata as Record<string, any>) || {}), deploymentStatus: "deploying" },
            updatedAt: new Date(),
        })
        .where(eq(projects.id, projectId));

    // Set up SSE response
    ctx.header("Content-Type", "text/event-stream");
    ctx.header("Cache-Control", "no-cache");
    ctx.header("Connection", "keep-alive");
    ctx.header("X-Accel-Buffering", "no"); // Disable nginx buffering

    // Create a readable stream for SSE
    const stream = new ReadableStream({
        async start(controller) {
            const encoder = new TextEncoder();

            try {
                // Stream deployment events
                for await (const event of VercelDeploymentService.deployProjectWithStream(token, projectId, project)) {
                    const sseData = formatSSEEvent(event.type, event.data);
                    controller.enqueue(encoder.encode(sseData));

                    // Update project status on status events
                    if (event.type === 'status') {
                        const statusData = event.data;
                        await db
                            .update(projects)
                            .set({
                                deploymentUrl: statusData.deploymentUrl,
                                lastDeployedAt: new Date(),
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: statusData.status?.toLowerCase() || "deploying",
                                    vercelDeploymentId: statusData.deploymentId,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }

                    // Update project on complete
                    if (event.type === 'complete') {
                        const completeData = event.data;
                        await db
                            .update(projects)
                            .set({
                                deploymentUrl: completeData.deploymentUrl,
                                lastDeployedAt: new Date(),
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: "ready",
                                    vercelDeploymentId: completeData.deploymentId,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }

                    // Update project on error
                    if (event.type === 'error') {
                        const errorData = event.data;
                        await db
                            .update(projects)
                            .set({
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: "error",
                                    deploymentError: errorData.message,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }
                }
            } catch (error: any) {
                console.error("[DeployController] Stream error:", error);

                // Send error event
                const errorEvent = formatSSEEvent('error', {
                    code: 'STREAM_ERROR',
                    message: error.message || 'Deployment stream failed',
                });
                controller.enqueue(encoder.encode(errorEvent));

                // Update project status
                await db
                    .update(projects)
                    .set({
                        metadata: {
                            ...((project.metadata as Record<string, any>) || {}),
                            deploymentStatus: "error",
                            deploymentError: error.message,
                        },
                        updatedAt: new Date(),
                    })
                    .where(eq(projects.id, projectId));
            } finally {
                controller.close();
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    });
}

/**
 * POST /api/vercel/redeploy-stream/:projectId
 * Redeploy a project to Vercel with SSE log streaming
 */
export async function redeployProjectStream(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    if (!projectId) {
        return ctx.json({ success: false, error: "Project ID is required" }, 400);
    }

    // Get and validate project
    const project = await getProjectByIdAction(projectId);

    if (project.userId !== user.id) {
        return ctx.json({
            success: false,
            error: "forbidden",
            message: "You can only redeploy your own projects",
        }, 403);
    }

    // Get valid Vercel token
    let token: string;
    try {
        token = await VercelTokenService.getValidToken(user.id);
    } catch (error: any) {
        if (error.message === "VERCEL_TOKEN_REQUIRED") {
            return ctx.json({
                success: false,
                error: "vercel_token_required",
                message: "Please provide your Vercel Personal Access Token to redeploy",
            }, 401);
        }
        if (error.message === "VERCEL_TOKEN_INVALID") {
            return ctx.json({
                success: false,
                error: "vercel_token_invalid",
                message: "Your Vercel token is invalid or expired. Please provide a new token.",
            }, 401);
        }
        throw error;
    }

    // Update project status to deploying
    await db
        .update(projects)
        .set({
            metadata: { ...((project.metadata as Record<string, any>) || {}), deploymentStatus: "deploying" },
            updatedAt: new Date(),
        })
        .where(eq(projects.id, projectId));

    // Set up SSE response
    ctx.header("Content-Type", "text/event-stream");
    ctx.header("Cache-Control", "no-cache");
    ctx.header("Connection", "keep-alive");
    ctx.header("X-Accel-Buffering", "no");

    // Create a readable stream for SSE
    const stream = new ReadableStream({
        async start(controller) {
            const encoder = new TextEncoder();

            try {
                // Stream deployment events
                for await (const event of VercelDeploymentService.deployProjectWithStream(
                    token,
                    projectId,
                    project
                )) {
                    const sseData = formatSSEEvent(event.type, event.data);
                    controller.enqueue(encoder.encode(sseData));

                    // Update project status on status events
                    if (event.type === 'status') {
                        const statusData = event.data;
                        await db
                            .update(projects)
                            .set({
                                deploymentUrl: statusData.deploymentUrl,
                                lastDeployedAt: new Date(),
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: statusData.status?.toLowerCase() || "deploying",
                                    vercelDeploymentId: statusData.deploymentId,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }

                    // Update project on complete
                    if (event.type === 'complete') {
                        const completeData = event.data;
                        await db
                            .update(projects)
                            .set({
                                deploymentUrl: completeData.deploymentUrl,
                                lastDeployedAt: new Date(),
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: "ready",
                                    vercelDeploymentId: completeData.deploymentId,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }

                    // Update project on error
                    if (event.type === 'error') {
                        const errorData = event.data;
                        await db
                            .update(projects)
                            .set({
                                metadata: {
                                    ...((project.metadata as Record<string, any>) || {}),
                                    deploymentStatus: "error",
                                    deploymentError: errorData.message,
                                },
                                updatedAt: new Date(),
                            })
                            .where(eq(projects.id, projectId));
                    }
                }
            } catch (error: any) {
                console.error("[DeployController] Redeploy stream error:", error);

                // Send error event
                const errorEvent = formatSSEEvent('error', {
                    code: 'STREAM_ERROR',
                    message: error.message || 'Redeployment stream failed',
                });
                controller.enqueue(encoder.encode(errorEvent));

                // Update project status
                await db
                    .update(projects)
                    .set({
                        metadata: {
                            ...((project.metadata as Record<string, any>) || {}),
                            deploymentStatus: "error",
                            deploymentError: error.message,
                        },
                        updatedAt: new Date(),
                    })
                    .where(eq(projects.id, projectId));
            } finally {
                controller.close();
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    });
}
