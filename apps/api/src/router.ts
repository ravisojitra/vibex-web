import { errorHandler } from "./middleware";
import { Hono } from "hono";
import { requireAuth } from "./middleware";

// Feature routers
import { projectRouter } from "./features/project";
import { chatRouter } from "./features/chat";
import { filesRouter } from "./features/files";
import { githubRouter } from "./features/github/routes";
import { supabaseRouter } from "./features/supabase";
import { vercelRouter } from "./features/vercel";
import { actionsRouter } from "./features/actions";
import { connectionsRouter } from "./features/connections";
import { assetsRouter } from "./features/assets";
import { billingRouter } from "./features/billing";

const router = new Hono();

// Error handler for router
router.onError((error, ctx) => errorHandler(error, ctx));

// Mount feature routers
router.route("/projects", projectRouter);
router.route("/agent", chatRouter);
router.route("/files", filesRouter);
router.route("/github", githubRouter);
router.route("/supabase", supabaseRouter);
router.route("/vercel", vercelRouter);
router.route("/actions", actionsRouter);
router.route("/connections", connectionsRouter);
router.route("/assets", assetsRouter);
router.route("/billing", billingRouter);

export default router;
