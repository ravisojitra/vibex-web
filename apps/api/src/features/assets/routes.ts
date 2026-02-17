/**
 * Assets Routes
 * Asset management and image upload operations
 */

import { Hono } from "hono";
import type { Context } from "hono";
import { requireAuth, errorHandler } from "@/middleware";
import { getProjectByIdAction, updateProjectAction } from "@/features/project";
import { APIError } from "@/lib/errors";
import { getSupabaseClient } from "@/lib/supabase";
import { getOrRecreateSandbox } from "@/sandbox";
import type { Project } from "@/lib/schema";
import type { SupabaseClient } from "@supabase/supabase-js";

// ============================================================================
// Constants
// ============================================================================

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Validates uploaded file for size and type
 */
function validateFile(file: File): void {
    if (!file) {
        throw new APIError("bad_request:filesystem", "No file uploaded");
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new APIError("bad_request:filesystem", "File size should be less than 5MB");
    }

    if (file.type && !ALLOWED_TYPES.includes(file.type)) {
        throw new APIError(
            "bad_request:filesystem",
            `File type ${file.type} is not allowed. Allowed types: ${ALLOWED_TYPES.join(', ')}`
        );
    }
}

/**
 * Generates a sanitized, unique filename
 */
async function generateUniqueFilename(
    supabase: SupabaseClient,
    originalName: string,
    userId: string,
    projectId: string
): Promise<{ filename: string; storagePath: string }> {
    const ext = originalName.split('.').pop() || '';
    const baseName = originalName
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9.-]/g, '_')
        .substring(0, 100);

    let filename = baseName ? `${baseName}.${ext}` : `${crypto.randomUUID()}.${ext}`;
    const folderPath = `${userId}/${projectId}`;

    // Check if file already exists
    const { data: existingFiles } = await supabase.storage
        .from('assets')
        .list(folderPath, { search: filename });

    if (existingFiles?.some(f => f.name === filename)) {
        const timestamp = Date.now();
        filename = baseName ? `${baseName}_${timestamp}.${ext}` : `${timestamp}_${crypto.randomUUID()}.${ext}`;
    }

    return {
        filename,
        storagePath: `${folderPath}/${filename}`
    };
}

/**
 * Uploads file to Supabase storage
 */
async function uploadToStorage(
    supabase: SupabaseClient,
    storagePath: string,
    buffer: Buffer,
    contentType: string
): Promise<void> {
    const { error } = await supabase.storage
        .from('assets')
        .upload(storagePath, buffer, { contentType, upsert: false });

    if (error) {
        throw new APIError("bad_request:filesystem", `Storage upload failed: ${error.message}`);
    }
}

/**
 * Updates project metadata with new asset
 */
async function addAssetToMetadata(
    project: Project,
    storagePath: string
): Promise<void> {
    const currentAssets = (project.metadata?.assets || []) as string[];
    await updateProjectAction(project.id, project.userId, {
        metadata: {
            ...project.metadata,
            assets: [...currentAssets, storagePath],
        },
    });
}

/**
 * Syncs asset to sandbox and commits to git (Relace + GitHub if connected)
 */
async function syncAssetToSandboxAndCommit(
    project: Project,
    filename: string,
    buffer: Buffer
): Promise<void> {
    const assetPath = project.projectType === "web" ? "public/images" : "assets/images";

    try {
        const sandbox = await getOrRecreateSandbox(project);

        // Upload file to sandbox
        await sandbox.writeFileBinary(`${assetPath}/${filename}`, buffer);

        // Commit and push to Relace
        await sandbox.gitCommit(`Add asset: ${filename}`);
        await sandbox.gitPushRelace();

        if (project.gitRepositoryUrl) {
            try {
                await sandbox.gitPushGithub();
            } catch (error) {
                console.warn("[Assets] GitHub push failed:", error);
            }
        }
    } catch (error) {
        console.warn("[Assets] Sandbox sync/commit failed:", error);
        // Non-critical - asset is already in Supabase storage
    }
}

/**
 * Builds asset response object
 */
function buildAssetResponse(
    supabase: SupabaseClient,
    filename: string,
    storagePath: string
) {
    const { data: publicData } = supabase.storage
        .from('assets')
        .getPublicUrl(storagePath);

    return {
        id: storagePath,
        filename,
        url: publicData.publicUrl,
        storagePath,
        createdAt: new Date().toISOString(),
    };
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * GET /assets/project/:projectId
 * Get all assets for a project
 */
async function getProjectAssets(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;

    const project = await getProjectByIdAction(projectId);

    if (project.userId !== user.id) {
        throw new APIError("forbidden:project", "You are not allowed to access assets for this project.");
    }

    const supabase = getSupabaseClient();
    const assets = (project.metadata?.assets || []) as string[];

    const assetObjects = assets.map((storagePath) => {
        const { data: publicData } = supabase.storage
            .from('assets')
            .getPublicUrl(storagePath);

        return {
            id: storagePath,
            filename: storagePath.split('/').pop() || '',
            url: publicData.publicUrl,
            storagePath,
            createdAt: new Date().toISOString(),
        };
    });

    return ctx.json({ success: true, data: { assets: assetObjects } });
}

/**
 * POST /assets/project/:projectId
 * Upload an asset for a project
 */
async function uploadAsset(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;

    // Validate project ownership
    const project = await getProjectByIdAction(projectId);
    if (project.userId !== user.id) {
        throw new APIError("forbidden:project", "You are not allowed to upload assets for this project.");
    }

    // Get and validate file
    const formData = await ctx.req.formData();
    const file = formData.get('file') as File;
    validateFile(file);

    const supabase = getSupabaseClient();
    const contentType = file.type || 'application/octet-stream';

    try {
        // Generate unique filename
        const { filename, storagePath } = await generateUniqueFilename(
            supabase,
            file.name,
            user.id,
            projectId
        );

        // Convert to buffer
        const buffer = Buffer.from(await file.arrayBuffer());

        // Step 1: Upload to storage (critical)
        await uploadToStorage(supabase, storagePath, buffer, contentType);

        // Step 2: Update metadata (critical)
        await addAssetToMetadata(project, storagePath);

        // Step 3: Sync to sandbox and commit to git (non-critical)
        await syncAssetToSandboxAndCommit(project, filename, buffer);

        // Build response
        const asset = buildAssetResponse(supabase, filename, storagePath);

        return ctx.json({ success: true, data: { asset } });

    } catch (error) {
        if (error instanceof APIError) throw error;

        console.error('Asset upload failed:', error);
        throw new APIError(
            "bad_request:filesystem",
            error instanceof Error ? error.message : "Failed to upload asset"
        );
    }
}

/**
 * DELETE /assets/project/:projectId/:assetId
 * Delete an asset (assetId is the storage path, URL encoded)
 */
async function deleteAsset(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId") as string;
    const assetId = decodeURIComponent(ctx.req.param("assetId") as string);

    // Validate project ownership
    const project = await getProjectByIdAction(projectId);
    if (project.userId !== user.id) {
        throw new APIError("forbidden:project", "You are not allowed to delete assets for this project.");
    }

    // Verify asset exists
    const currentAssets = (project.metadata?.assets || []) as string[];
    if (!currentAssets.includes(assetId)) {
        throw new APIError("not_found:filesystem", "Asset not found in project");
    }

    const supabase = getSupabaseClient();
    const filename = assetId.split('/').pop() || '';
    const assetPath = project.projectType === "web" ? "public/images" : "assets/images";
    const sandbox = await getOrRecreateSandbox(project);

    // Run critical deletions in parallel
    const results = await Promise.allSettled([
        supabase.storage.from('assets').remove([assetId]),
        updateProjectAction(projectId, user.id, {
            metadata: {
                ...project.metadata,
                assets: currentAssets.filter(path => path !== assetId),
            },
        }),
        sandbox.deleteFile(`public/images/${filename}`)
    ]);

    // Log critical failures
    const criticalOps = ['Storage', 'Database'];
    results.forEach((result, index) => {
        if (result.status === 'rejected') {
            console.warn(`${criticalOps[index]} deletion failed:`, result.reason);
        }
    });

    // Delete from sandbox and commit (non-critical)
    try {
        await sandbox.gitCommit(`Remove asset: ${filename}`);
        await sandbox.gitPushRelace();
        console.log(`[Assets] Asset ${filename} removal committed and pushed to Relace`);

        // Push to GitHub if connected
        if (project.gitRepositoryUrl) {
            await sandbox.gitPushGithub();
        }
    } catch (error) {
        console.warn("[Assets] Sandbox deletion/commit failed:", error);
    }

    return ctx.json({
        success: true,
        data: { deleted: true, message: "Asset deleted successfully" }
    });
}

// ============================================================================
// Router Setup
// ============================================================================

const assetsRouter = new Hono();

assetsRouter.onError((error, ctx) => errorHandler(error, ctx));
assetsRouter.use("*", requireAuth);

assetsRouter.get("/project/:projectId", getProjectAssets);
assetsRouter.post("/project/:projectId", uploadAsset);
assetsRouter.delete("/project/:projectId/:assetId", deleteAsset);

export { assetsRouter };
