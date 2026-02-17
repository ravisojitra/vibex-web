import { Hono } from "hono";
import { requireAuth, errorHandler } from "@/middleware";

// Global-level connection controllers
import {
  connectSupabase,
  supabaseCallback,
  listConnectedSupabaseOrganizations,
  listSupabaseProjects,
  disconnectSupabaseConnection,
} from "./controllers/oauth.controller";

// Project-level binding controllers
import {
  linkSupabaseProject,
  createCloudSupabaseProject,
  claimPlatformProject,
  getProjectBindingDetails,
} from "./controllers/project-binding.controller";

/**
 * Supabase Routes
 * All routes for Supabase OAuth and Management API operations
 */
const supabaseRouter = new Hono();

// Error handler
supabaseRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes except callback
supabaseRouter.use("*", async (ctx, next) => {
  // Skip auth for callback route (OAuth redirect)
  if (ctx.req.path.endsWith("/callback")) {
    return next();
  }
  return requireAuth(ctx, next);
});

// ============================================================================
// OAuth Routes
// ============================================================================
supabaseRouter.get("/connect", connectSupabase);
supabaseRouter.get("/callback", supabaseCallback);

// Connection management
supabaseRouter.get("/projects", listSupabaseProjects); // Lists user's Supabase projects (grouped by org)
supabaseRouter.post("/disconnect", disconnectSupabaseConnection);
supabaseRouter.get("/connected-organizations", listConnectedSupabaseOrganizations);

// ============================================================================
// PROJECT-LEVEL ROUTES (Database Bindings)
// ============================================================================

supabaseRouter.post("/connect-project/:projectId", linkSupabaseProject);
supabaseRouter.get("/binding-details/:projectId", getProjectBindingDetails);

// Platform-managed (Cloud) Supabase projects
supabaseRouter.post("/create-cloud/:projectId", createCloudSupabaseProject);
supabaseRouter.post("/claim/:projectId", claimPlatformProject);

export { supabaseRouter };
