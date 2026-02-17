import { Hono } from "hono";
import { requireAuth, errorHandler, validateBody } from "@/middleware";

import {
    saveVercelToken,
    getVercelStatus,
    removeVercelToken,
} from "./controllers/token.controller";

import {
    getDeploymentStatus,
    deployProjectStream,
    redeployProjectStream,
} from "./controllers/deploy.controller";

import { saveTokenSchema } from "./schemas/vercel.schemas";

const vercelRouter = new Hono();

// Error handler
vercelRouter.onError((error, ctx) => errorHandler(error, ctx));

// Apply auth middleware to all routes
vercelRouter.use("*", requireAuth);

// Token management routes
vercelRouter.post("/token", validateBody(saveTokenSchema), saveVercelToken);
vercelRouter.get("/status", getVercelStatus);
vercelRouter.delete("/token", removeVercelToken);

// Deployment routes
vercelRouter.get("/deployment/:projectId", getDeploymentStatus);
vercelRouter.post("/deploy/:projectId", deployProjectStream);
vercelRouter.post("/redeploy/:projectId", redeployProjectStream);

export { vercelRouter };
