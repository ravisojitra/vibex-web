import { Hono } from "hono";
import { requireAuth, errorHandler } from "@/middleware";
import {
  connectGitHub,
  githubCallback,
  checkGitHubStatus,
  getGitHubInstallations,
} from "./controllers/auth.controller";
import { transferRepository } from "./routes/github.routes";

/**
 * GitHub Routes
 * All GitHub App-related routes (installation, transfer, sync, webhooks)
 */
const githubRouter = new Hono();

// Error handler for GitHub router
githubRouter.onError((error, ctx) => errorHandler(error, ctx));

githubRouter.use("*", requireAuth);

// ============================================================================
// Auth Routes (GitHub App Installation)
// ============================================================================
githubRouter.get("/connect", connectGitHub);
githubRouter.get("/callback", githubCallback);
githubRouter.get("/status", checkGitHubStatus);
githubRouter.get("/installations", getGitHubInstallations);

// ============================================================================
// Transfer Routes (Admin → User)
// ============================================================================
githubRouter.post("/transfer/:projectId", transferRepository);

export { githubRouter };
