import { db } from "@/lib/db";
import { projects, userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { Webhooks } from "@octokit/webhooks";
import { GITHUB_APP_CONFIG } from "../config/app.config";
import { SyncService } from "./sync.service";
import type { Context } from "hono";
import { getOrRecreateSandbox } from "@/sandbox";

const webhooks = new Webhooks({
  secret: GITHUB_APP_CONFIG.webhookSecret,
});

webhooks.on("push", async ({ payload }) => {
  console.log("📥 Received push event:", payload.repository.full_name);

  try {
    const repoUrl = payload.repository.html_url;
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.gitRepositoryUrl, repoUrl))
      .limit(1);

    if (!project) {
      console.log("⚠️  Project not found for repo:", repoUrl);
      return;
    }

    const headCommit = payload.head_commit;
    if (!headCommit) {
      console.log("⚠️  No head commit in payload");
      return;
    }

    console.log(`🔄 Syncing GitHub → Daytona for project: ${project.id}`);

    const result = await SyncService.handleWebhookPush(
      project.id,
      project.userId,
      headCommit.message,
      headCommit.id
    );

    if (result.success) {
      console.log(`✅ Synced GitHub → Daytona successfully for project: ${project.id}`);
    } else {
      console.error(`❌ Failed to sync for project ${project.id}:`, result.error);
    }
  } catch (error) {
    console.error("❌ Webhook push handler error:", error);
  }
});

// Handle installation events
webhooks.on("installation.created", async ({ payload }) => {
  console.log("📦 GitHub App installed:", payload.installation.id);
  const account = payload.installation.account as any;
  console.log("   Account:", account?.login || account?.name || "Unknown");
  // Installation is handled in callback, no action needed here
});

webhooks.on("installation.deleted", async ({ payload }) => {
  console.log("🗑️  GitHub App uninstalled:", payload.installation.id);
  const account = payload.installation.account as any;
  console.log("   Account:", account?.login || account?.name || "Unknown");

  try {
    // Clear installation data from DB
    await db
      .update(userConfig)
      .set({
        githubAppInstallationId: null,
        githubUsername: null,
        githubUserId: null,
        githubUserAccessToken: null,
        githubUserRefreshToken: null,
        githubUserTokenExpiresAt: null,
        githubAppConnectedAt: null,
      })
      .where(eq(userConfig.githubAppInstallationId, String(payload.installation.id)));

    console.log("✅ Cleared installation data from database");
  } catch (error) {
    console.error("❌ Failed to clear installation data:", error);
  }
});

// Handle installation_repositories events (when user adds/removes repos)
webhooks.on("installation_repositories.added", async ({ payload }) => {
  console.log("➕ Repositories added to installation:", payload.installation.id);
  console.log("   Repos:", payload.repositories_added.map((r) => r.full_name).join(", "));
});

webhooks.on("installation_repositories.removed", async ({ payload }) => {
  console.log("➖ Repositories removed from installation:", payload.installation.id);
  console.log("   Repos:", payload.repositories_removed.map((r) => r.full_name).join(", "));
});

webhooks.on("repository.deleted", async ({ payload }) => {
  console.log("🗑️  Repository deleted:", payload.repository.full_name);

  try {
    const repoUrl = payload.repository.html_url;
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.gitRepositoryUrl, repoUrl))
      .limit(1);

    if (!project) {
      console.log("⚠️  Project not found for deleted repo:", repoUrl);
      return;
    }

    if (project.sandboxId) {
      const sandbox = await getOrRecreateSandbox(project);
      await sandbox.gitRemoveRemote();
      console.log("✅ Removed Git remote from sandbox");
    }

    await db
      .update(projects)
      .set({ gitRepositoryUrl: null })
      .where(eq(projects.id, project.id));

    console.log("✅ Cleared gitRepositoryUrl from database");
  } catch (error) {
    console.error("❌ Failed to handle repository deletion:", error);
  }
});

/**
 * Main webhook endpoint handler
 */
export async function githubWebhook(c: Context) {
  const signature = c.req.header("x-hub-signature-256");
  const event = c.req.header("x-github-event");
  const deliveryId = c.req.header("x-github-delivery");
  const body = await c.req.text();

  console.log(`📨 Webhook received: ${event} (${deliveryId})`);

  if (!signature) {
    console.error("❌ No signature provided");
    return c.json({ error: "No signature" }, 401);
  }

  try {
    // Verify and process webhook
    await webhooks.verifyAndReceive({
      id: deliveryId || crypto.randomUUID(),
      name: event as any,
      signature,
      payload: body,
    });

    console.log(`✅ Webhook processed successfully: ${event}`);
    return c.json({ success: true });
  } catch (error: any) {
    console.error("❌ Webhook verification failed:", error.message);
    return c.json({ error: "Verification failed" }, 401);
  }
}