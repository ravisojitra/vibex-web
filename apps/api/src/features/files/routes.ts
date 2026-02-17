/**
 * Files Routes
 * File management and codebase operations
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { requireAuth, errorHandler } from "@/middleware";
import { RelaceService } from "@/features/relace";
import { getProjectByIdAction } from "@/features/project";
import { APIError } from "@/lib/errors";
import { getSupabaseClient } from "@/lib/supabase";
import { SandboxFactory, getOrRecreateSandbox } from "@/sandbox";
import JSZip from "jszip";

const filesRouter = new Hono();

// Error handler for files router
filesRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes
filesRouter.use("*", requireAuth);

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * GET /files/:projectId
 * Get all files for a project from Relace (source of truth)
 */
async function getProjectFiles(ctx: Context) {
    const projectId = ctx.req.param("projectId") as string;

    const project = await getProjectByIdAction(projectId);
    if (project.relaceRepoId) {
        try {
            const files = await RelaceService.readFiles(project.relaceRepoId);
            if (files.length > 0) {
                console.log(`[ChatService] Loaded ${files.length} files from Relace`);
                return ctx.json({ success: true, data: files });
            }
        } catch (error) {
            console.error("[ChatService] Failed to read from Relace:", error);
        }
    }

    // Fallback to sandbox read
    console.log("[ChatService] Falling back to sandbox file read");
    const sandbox = await getOrRecreateSandbox(project);
    const files = await sandbox.readAllFiles();
    return ctx.json({ success: true, data: files });
}

/**
 * PUT /files/:projectId
 * Update files in a project - commits and pushes to Relace
 */
async function updateProjectFiles(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;

    const { filePath, content } = await ctx.req.json();

    const project = await getProjectByIdAction(projectId);
    if (project.userId !== user.id) {
        throw new APIError("forbidden:project", "You are not allowed to update files for this project. Access denied.");
    }

    if (!project.sandboxId) {
        throw new APIError("bad_request:filesystem", "No sandbox found for this project");
    }

    try {
        const sandbox = await getOrRecreateSandbox(project);

        // Upload file to sandbox
        await sandbox.uploadFile(filePath, content);

        // Commit and push to Relace
        await sandbox.gitCommit(`Update ${filePath}`);
        await sandbox.gitPushRelace();

        // Push to GitHub if user has connected
        if (project.gitRepositoryUrl) {
            await sandbox.gitPushGithub();
        }
        return ctx.json({ success: true, data: { message: "Files updated successfully" } });
    } catch (error) {
        console.error("[FilesRoutes] Failed to update files:", error);
        throw new APIError("bad_request:filesystem", "Failed to update files");
    }
}

/**
 * POST /files/upload
 * Upload a file to storage
 */
async function uploadFiles(ctx: Context) {
    const user = ctx.get("user");

    const formData = await ctx.req.formData();
    const file = formData.get('file') as File;

    // Validate file
    if (!file) {
        throw new APIError("bad_request:filesystem", "No file uploaded");
    }


    // Validate file size (max 10MB)
    if (file.size > 5 * 1024 * 1024) {
        throw new APIError("bad_request:filesystem", "File size should be less than 5MB");
    }

    // Validate content type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (file.type && !allowedTypes.includes(file.type)) {
        throw new APIError("bad_request:filesystem", `File type ${file.type} is not allowed. Allowed types: ${allowedTypes.join(', ')}`);
    }

    const supabase = getSupabaseClient();
    const contentType = file.type || 'application/octet-stream'

    try {
        // generate a unique path
        const ext = file.name.split('.').pop()
        const fileName = `${crypto.randomUUID()}${ext ? '.' + ext : ''}`
        const filePath = `${user.id}/${fileName}`

        const { error } = await supabase.storage
            .from('uploads')
            .upload(filePath, file, {
                contentType,
                upsert: false,
            })

        if (error) {
            console.error(error)
            throw new APIError("bad_request:filesystem", error.message);
        }

        const { data: publicData } = supabase.storage
            .from('uploads')
            .getPublicUrl(filePath)

        const url = publicData.publicUrl

        return ctx.json({
            success: true, data: {
                url,          // full public URL
                pathname: filePath, // path inside bucket
                contentType,  // mime type
            }
        })
    } catch (error) {
        console.error(error)
        throw new APIError("bad_request:filesystem", error instanceof Error ? error.message : "Failed to upload file");
    }
}

/**
 * GET /files/download/:projectId
 * Download project codebase as a ZIP file with all files including binary assets
 */
async function downloadProjectCodebase(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;

    const project = await getProjectByIdAction(projectId);
    if (project.userId !== user.id) {
        throw new APIError("forbidden:project", "You are not allowed to download files for this project. Access denied.");
    }

    // Load files from backup
    const sandbox = await getOrRecreateSandbox(project);
    const files = await sandbox.readAllFiles();

    if (files.length === 0) {
        throw new APIError("bad_request:filesystem", "No files found for this project");
    }

    // Create ZIP file
    const zip = new JSZip();

    for (const file of files) {
        if (file.encoding === 'base64') {
            // Decode base64 and add as binary file
            const buffer = Buffer.from(file.code, 'base64');
            zip.file(file.path, buffer);
        } else {
            // Add as text file
            zip.file(file.path, file.code);
        }
    }

    // Generate ZIP buffer
    const zipBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
    });

    // Set response headers for file download
    const filename = `${project.name || 'project'}-${projectId}.zip`;
    ctx.header('Content-Type', 'application/zip');
    ctx.header('Content-Disposition', `attachment; filename="${filename}"`);
    ctx.header('Content-Length', zipBuffer.length.toString());

    return ctx.body(zipBuffer as unknown as null);
}

// ============================================================================
// Route Registration
// ============================================================================

// Upload route (must come before /:projectId to avoid conflicts)
filesRouter.post("/upload", uploadFiles);

// Download route (must come before /:projectId to avoid conflicts)
filesRouter.get("/download/:projectId", downloadProjectCodebase);

// Project file routes
filesRouter.get("/:projectId", getProjectFiles);
filesRouter.put("/:projectId", updateProjectFiles);

export { filesRouter };
